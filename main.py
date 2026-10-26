"""
TrustX AI - FastAPI Application Server
Entrypoint for the Multi-Modal Digital Trust & Identity Verification System.
"""

import os
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, RedirectResponse

from app.core.config import settings
from app.api.endpoints import router as api_router
from app.api.media_endpoints import router as media_router
from app.engines.audit_chain import audit_chain
from app.synthetic.dataset_generator import dataset_generator

# Initialize FastAPI application
app = FastAPI(
    title=f"{settings.APP_NAME} - Academic Prototype",
    version=settings.APP_VERSION,
    description="Multi-Modal Digital Trust & Identity Verification System with Explainable AI and Cryptographic Audit Ledger",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Enable CORS for frontend and dev tools
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Ensure runtime directories exist
settings.init_directories()

# Mount Static Directories for uploaded files and synthetic specimens
app.mount(
    "/data/uploads",
    StaticFiles(directory=str(settings.UPLOAD_DIR), html=False),
    name="uploads"
)
app.mount(
    "/data/synthetic_samples",
    StaticFiles(directory=str(settings.SYNTHETIC_DIR), html=False),
    name="synthetic"
)

# Include primary API router (/api/...)
app.include_router(api_router)
# Include media router directly under /media to seamlessly serve both /api/media and /media routes
app.include_router(media_router)

# Mount Frontend static assets and SPA fallback
FRONTEND_DIST = settings.BASE_DIR / "frontend" / "dist"
if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend_assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        # Never hijack API, media, docs, redoc, or data endpoints with HTML or null
        if full_path.startswith(("api", "media", "docs", "redoc", "openapi.json", "data")):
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
    # Verify audit chain initialization
    audit_chain.get_latest_block()
    # Pre-generate synthetic benchmark specimens if not already generated
    try:
        dataset_generator.generate_preset_scenarios()
    except Exception as e:
        print(f"Warning generating synthetic specimens: {e}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host=settings.HOST, port=settings.PORT, reload=settings.DEBUG)
