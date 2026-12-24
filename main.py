"""
TrustX AI - FastAPI Application Server
Entrypoint for the Multi-Modal Digital Trust & Identity Verification System.
Keeps /api/health/live instant with zero heavy imports or database connections
at module load time, and formats startup configuration failures as one clear line.
"""

import logging
import os
import threading
from pathlib import Path
from typing import List
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, RedirectResponse, JSONResponse

_BASE_DIR = Path(__file__).resolve().parent
_APP_NAME = os.getenv("APP_NAME", "TrustX AI")
_APP_VERSION = os.getenv("APP_VERSION", "1.0.0")
_LIVE_PATHS = ("/api/health/live", "/api/health/live/")
_EXEMPT_APP_CHECK_PATHS = (
    "/api/health",
    "/api/health/",
    "/api/health/live",
    "/api/health/live/",
    "/api/health/ready",
    "/api/health/ready/",
    "/api/security/app-check/status",
    "/api/security/app-check/verify",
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


def _initial_cors_origins() -> List[str]:
    env_val = os.getenv("CORS_ORIGINS")
    if env_val is not None:
        return [o.strip() for o in env_val.split(",") if o.strip()]
    prod_origins = [
        "https://trustx-ai.web.app",
        "https://trustx-ai.firebaseapp.com",
        "https://localhost",
        "capacitor://localhost",
    ]
    if os.getenv("APP_ENV", "production") == "production":
        return prod_origins
    return prod_origins + [
        "http://localhost",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ]


def _format_startup_error_line(exc: Exception) -> str:
    """Extract a single clear error line without echoing secret values."""
    errors_fn = getattr(exc, "errors", None)
    if callable(errors_fn):
        try:
            errs = errors_fn()
            if errs and isinstance(errs, list):
                first = errs[0]
                msg = str(first.get("msg") or "").strip()
                if msg.startswith("Value error, "):
                    msg = msg[len("Value error, "):]
                loc = first.get("loc") or ()
                if loc and not any(str(part).upper() in msg.upper() for part in loc):
                    field_name = ".".join(str(part) for part in loc)
                    msg = f"{field_name}: {msg}" if msg else f"{field_name} is invalid."
                if msg:
                    return " ".join(msg.splitlines()).strip()
        except Exception:
            pass
    msg = " ".join(str(exc).splitlines()).strip()
    return msg or exc.__class__.__name__


def _parse_bind_port(default: int = 8000) -> int:
    raw = os.getenv("PORT")
    if raw is None or not raw.strip():
        return default
    try:
        port = int(raw.strip())
    except ValueError as exc:
        raise ValueError("PORT must be a valid integer.") from exc
    if not (1 <= port <= 65535):
        raise ValueError("PORT must be between 1 and 65535.")
    return port


# Initialize FastAPI application before any heavy imports or database calls
app = FastAPI(
    title=f"{_APP_NAME} - Academic Prototype",
    version=_APP_VERSION,
    description="Multi-Modal Digital Trust & Identity Verification System with Explainable AI and Cryptographic Audit Ledger",
    docs_url="/docs",
    redoc_url="/redoc",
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


# Register zero-dependency liveness routes BEFORE any heavy import or DB connection
@app.get("/api/health/live", tags=["Health & Security"])
@app.get("/api/health/live/", tags=["Health & Security"])
def get_health_live():
    """Instant, zero-dependency liveness and keep-alive probe."""
    return JSONResponse(status_code=200, content={"status": "ok"})


@app.head("/api/health/live", tags=["Health & Security"])
@app.head("/api/health/live/", tags=["Health & Security"])
def head_health_live():
    """Instant HEAD liveness and UptimeRobot keep-alive probe."""
    return Response(status_code=200, media_type="application/json")


_init_lock = threading.Lock()
_app_initialized = False


def _ensure_app_initialized() -> None:
    """Lazily import heavy engines/routers and register routes on first non-live request."""
    global _app_initialized
    if _app_initialized:
        return
    with _init_lock:
        if _app_initialized:
            return

        from app.core.config import settings
        from app.api.endpoints import router as api_router
        from app.api.media_endpoints import router as media_router, analysis_router
        from app.api.portal_endpoints import portal_router, share_router, render_share_verify_response

        settings.init_directories()

        # Identity uploads (/data/uploads) are NEVER mounted publicly; served strictly via
        # authenticated GET /api/files/{kind}/{filename}.
        # Non-sensitive synthetic sample images are mounted only in academic_demo mode.
        if settings.APP_ENV == "academic_demo":
            app.mount(
                "/data/synthetic_samples",
                StaticFiles(directory=str(settings.SYNTHETIC_DIR), html=False),
                name="synthetic",
            )

        app.include_router(api_router)
        app.include_router(portal_router)
        app.include_router(share_router)

        og_static_dir = settings.BASE_DIR / "app" / "static" / "og"
        if og_static_dir.exists():
            app.mount(
                "/share/og",
                StaticFiles(directory=str(og_static_dir), html=False),
                name="share_og_images",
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
        frontend_dist = settings.BASE_DIR / "frontend" / "dist"
        if frontend_dist.exists():
            assets_dir = frontend_dist / "assets"
            if assets_dir.exists():
                app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend_assets")

            @app.get("/{full_path:path}")
            async def serve_spa(full_path: str):
                # Never hijack API, media, docs, redoc, or data endpoints with HTML or null
                if full_path.startswith(("api", "media", "analysis", "docs", "redoc", "openapi.json", "data")):
                    raise HTTPException(status_code=404, detail=f"API endpoint '/{full_path}' not found")
                file_path = frontend_dist / full_path
                if file_path.exists() and file_path.is_file():
                    return FileResponse(file_path)
                return FileResponse(frontend_dist / "index.html")
        else:
            @app.get("/")
            def index():
                return RedirectResponse(url="/docs")

        _app_initialized = True


@app.middleware("http")
async def firebase_app_check_middleware(request: Request, call_next):
    """
    Enforce Firebase App Check verification on custom backend /api/* routes
    when FIREBASE_APP_CHECK_ENFORCE is enabled.
    """
    path = request.url.path
    if (
        request.method == "OPTIONS"
        or path in _EXEMPT_APP_CHECK_PATHS
        or path.startswith("/api/verify/")
        or not (path.startswith("/api/") or path.startswith("/media/"))
    ):
        return await call_next(request)

    from app.core.config import settings
    from app.core.app_check import verify_app_check_token

    if settings.FIREBASE_APP_CHECK_ENFORCE:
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
async def lazy_init_middleware(request: Request, call_next):
    """Keep /api/health/live instantaneous before any heavy import or DB connection."""
    if request.url.path not in _LIVE_PATHS:
        _ensure_app_initialized()
    return await call_next(request)


# Register CORSMiddleware LAST so it is outermost and wraps 401/429/500 middleware responses
app.add_middleware(
    CORSMiddleware,
    allow_origins=_initial_cors_origins(),
    allow_credentials=True,
    allow_methods=["GET", "HEAD", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Firebase-AppCheck", "Accept", "Origin"],
)


@app.on_event("startup")
def startup_event():
    """
    Lightweight startup validation without heavy ML/CV imports or blocking DB calls.
    Any fatal config error is logged as one clear line naming the variable (never its value).
    """
    _install_access_log_filter()
    startup_logger = logging.getLogger("trustx.startup")

    try:
        from app.core.config import settings

        validation = settings.validate_startup_config(raise_on_error=True)
    except Exception as exc:
        one_line = _format_startup_error_line(exc)
        startup_logger.error("[TrustX Startup ERROR] %s", one_line)
        raise SystemExit(1) from exc

    if validation["valid"]:
        startup_logger.info(
            "[TrustX Startup] Gemini backend validated (model=%s, source=%s, key_len=%d, sdk=%s)",
            validation["gemini_model"],
            validation["key_source"],
            validation["key_length"],
            validation["sdk_version"],
        )
    for warn in validation["warnings"]:
        startup_logger.warning("[TrustX Startup] %s", warn)
    app.state.startup_validation = validation

    # One-time initial production admin bootstrap (only if env vars are present and writable)
    has_bootstrap_env = bool(
        (os.getenv("INITIAL_ADMIN_EMAIL") or "").strip()
        or (os.getenv("INITIAL_ADMIN_PASSWORD") or "")
    )
    if has_bootstrap_env:
        if validation.get("read_only"):
            startup_logger.warning(
                "[TrustX Startup] Skipping INITIAL_ADMIN_* bootstrap because storage is in read-only mode "
                "(set FIREBASE_SERVICE_ACCOUNT_JSON to enable writes)."
            )
        else:
            try:
                from app.core.user_store import user_store
                from app.engines.audit_chain import audit_chain

                bootstrapped_admin = user_store.bootstrap_initial_admin_from_env()
                if bootstrapped_admin:
                    startup_logger.info(
                        "[TrustX Startup] Initial administrator account created (id=%s)",
                        bootstrapped_admin["id"],
                    )
                    audit_chain.record_event(
                        event_type="INITIAL_ADMIN_BOOTSTRAPPED",
                        case_id=bootstrapped_admin["id"],
                        payload={"email": bootstrapped_admin["email"], "role": bootstrapped_admin["role"]},
                        details={"source": "startup_env"},
                    )
            except Exception as exc:
                one_line = _format_startup_error_line(exc)
                startup_logger.error("[TrustX Startup ERROR] %s", one_line)
                raise SystemExit(1) from exc

    # Pre-generate synthetic benchmark specimens only in academic_demo mode
    if settings.APP_ENV == "academic_demo":
        try:
            from app.synthetic.dataset_generator import dataset_generator

            dataset_generator.generate_preset_scenarios()
        except Exception as exc:
            startup_logger.warning("[TrustX Startup] Warning generating synthetic specimens: %s", exc)


if __name__ == "__main__":
    import sys
    import uvicorn

    try:
        bind_port = _parse_bind_port(8000)
    except ValueError as exc:
        logging.getLogger("trustx.startup").error("[TrustX Startup ERROR] %s", _format_startup_error_line(exc))
        sys.exit(1)

    bind_host = os.getenv("HOST", "0.0.0.0")
    debug_mode = os.getenv("DEBUG", "false").lower() == "true"
    uvicorn.run("main:app", host=bind_host, port=bind_port, reload=debug_mode)
