"""
TrustX AI - FastAPI Application Server
Entrypoint for the Multi-Modal Digital Trust & Identity Verification System.
"""

import logging
import os
from pathlib import Path
from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, RedirectResponse, JSONResponse

from app.core.config import settings
from app.core.app_check import verify_app_check_token
from app.core.user_store import user_store
from app.api.endpoints import router as api_router
from app.api.media_endpoints import router as media_router, analysis_router
from app.api.portal_endpoints import portal_router, share_router, render_share_verify_response
from app.engines.audit_chain import audit_chain

# Initialize FastAPI application
app = FastAPI(
    title=f"{settings.APP_NAME} - Academic Prototype",
    version=settings.APP_VERSION,
    description="Multi-Modal Digital Trust & Identity Verification System with Explainable AI and Cryptographic Audit Ledger",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Enable CORS for Firebase Hosting production frontend, Capacitor mobile shell, and local dev tools
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "HEAD", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Firebase-AppCheck", "Accept", "Origin"],
)


class HealthLiveAccessFilter(logging.Filter):
    """Suppress repetitive uvicorn access-log lines for /api/health/live keep-alive pings."""

    def filter(self, record: logging.LogRecord) -> bool:
        return "/api/health/live" not in record.getMessage()


def _install_access_log_filter() -> None:
    access_logger = logging.getLogger("uvicorn.access")
    if not any(isinstance(f, HealthLiveAccessFilter) for f in access_logger.filters):
        access_logger.addFilter(HealthLiveAccessFilter())


_install_access_log_filter()


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    """Attach hardened security headers to all HTTP responses."""
    response = await call_next(request)
    response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    if "Content-Security-Policy" not in response.headers:
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self'; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data: blob: https:; "
            "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com "
            "https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://trustx-ai-api.onrender.com; "
            "frame-ancestors 'none'; "
            "base-uri 'self'; "
            "form-action 'self'"
        )
    return response


@app.middleware("http")
async def firebase_app_check_middleware(request: Request, call_next):
    """
    Enforce Firebase App Check verification on custom backend /api/* routes
    when FIREBASE_APP_CHECK_ENFORCE is enabled.
    """
    path = request.url.path
    exempt_paths = (
        "/api/health",
        "/api/health/",
        "/api/health/live",
        "/api/health/live/",
        "/api/health/ready",
        "/api/health/ready/",
        "/api/security/app-check/status",
        "/api/security/app-check/verify",
    )
    if (
        settings.FIREBASE_APP_CHECK_ENFORCE
        and request.method != "OPTIONS"
        and (path.startswith("/api/") or path.startswith("/media/"))
        and path not in exempt_paths
        and not path.startswith("/api/verify/")
    ):
        token = request.headers.get("X-Firebase-AppCheck")
        result = verify_app_check_token(token)
        if not result.get("verified"):
            return JSONResponse(
                status_code=401,
                content={
                    "detail": result.get("error", "Firebase App Check verification failed."),
                    "app_check_verified": False,
                },
            )
        request.state.app_check = result
    return await call_next(request)

# Ensure runtime directories exist
settings.init_directories()

# Identity uploads (/data/uploads) are NEVER mounted publicly; served strictly via
# authenticated GET /api/files/{kind}/{filename}.
# Non-sensitive synthetic sample images are mounted only in academic_demo mode.
if settings.APP_ENV == "academic_demo":
    app.mount(
        "/data/synthetic_samples",
        StaticFiles(directory=str(settings.SYNTHETIC_DIR), html=False),
        name="synthetic"
    )

# Include primary API router (/api/...)
app.include_router(api_router)
app.include_router(portal_router)
app.include_router(share_router)

_OG_STATIC_DIR = settings.BASE_DIR / "app" / "static" / "og"
if _OG_STATIC_DIR.exists():
    app.mount(
        "/share/og",
        StaticFiles(directory=str(_OG_STATIC_DIR), html=False),
        name="share_og_images",
    )

_CRAWLER_UA_RE = (
    "whatsapp",
    "facebookexternalhit",
    "facebot",
    "telegrambot",
    "twitterbot",
    "slackbot",
    "linkedinbot",
    "discordbot",
)


@app.get("/verify/{token}")
def verify_spa_or_crawler(token: str, request: Request):
    """Serve OpenGraph HTML to link crawlers on /verify/{token}, or SPA shell to browsers."""
    ua = (request.headers.get("user-agent") or "").lower()
    if any(marker in ua for marker in _CRAWLER_UA_RE):
        return render_share_verify_response(
            request=request,
            token=token,
            cert_id=request.query_params.get("id"),
        )
    dist_index = settings.BASE_DIR / "frontend" / "dist" / "index.html"
    if dist_index.exists():
        return FileResponse(dist_index)
    return render_share_verify_response(
        request=request,
        token=token,
        cert_id=request.query_params.get("id"),
    )
# Include media & unified analysis routers under both /api/... and direct mount paths
app.include_router(media_router)
app.include_router(analysis_router, prefix="/api")
app.include_router(analysis_router)

# Mount Frontend static assets and SPA fallback
FRONTEND_DIST = settings.BASE_DIR / "frontend" / "dist"
if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend_assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        # Never hijack API, media, docs, redoc, or data endpoints with HTML or null
        if full_path.startswith(("api", "media", "analysis", "docs", "redoc", "openapi.json", "data")):
            raise HTTPException(status_code=404, detail=f"API endpoint '/{full_path}' not found")
        file_path = FRONTEND_DIST / full_path
        if file_path.exists() and file_path.is_file():
            return FileResponse(file_path)
        return FileResponse(FRONTEND_DIST / "index.html")
else:
    @app.get("/")
    def index():
        return RedirectResponse(url="/docs")

@app.on_event("startup")
def startup_event():
    _install_access_log_filter()
    startup_logger = logging.getLogger("trustx.startup")
    # Validate startup configuration (without printing any secret values)
    validation = settings.validate_startup_config(raise_on_error=True)
    if validation["valid"]:
        startup_logger.info(
            "[TrustX Startup] Gemini backend validated (model=%s, source=%s, key_len=%d, sdk=%s)",
            validation["gemini_model"],
            validation["key_source"],
            validation["key_length"],
            validation["sdk_version"],
        )
    else:
        for warn in validation["warnings"]:
            startup_logger.warning("[TrustX Startup] %s", warn)
    app.state.startup_validation = validation

    # Verify audit chain initialization
    audit_chain.get_latest_block()
    # One-time initial production admin bootstrap (reads & clears INITIAL_ADMIN_* env vars)
    bootstrapped_admin = user_store.bootstrap_initial_admin_from_env()
    if bootstrapped_admin:
        startup_logger.info(
            "[TrustX Startup] Initial administrator account created (id=%s, email=%s)",
            bootstrapped_admin["id"],
            bootstrapped_admin["email"],
        )
        audit_chain.record_event(
            event_type="INITIAL_ADMIN_BOOTSTRAPPED",
            case_id=bootstrapped_admin["id"],
            payload={"email": bootstrapped_admin["email"], "role": bootstrapped_admin["role"]},
            details={"source": "startup_env"},
        )
    # Pre-generate synthetic benchmark specimens only in academic_demo mode
    if settings.APP_ENV == "academic_demo":
        try:
            from app.synthetic.dataset_generator import dataset_generator

            dataset_generator.generate_preset_scenarios()
        except Exception as e:
            startup_logger.warning("Warning generating synthetic specimens: %s", e)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host=settings.HOST, port=settings.PORT, reload=settings.DEBUG)
