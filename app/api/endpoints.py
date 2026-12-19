"""
TrustX AI - REST API Router Aggregator
Mounts modular routers under `/api`: health, config, auth, audit, synthetic, cases, assess, and media.
"""

from fastapi import APIRouter

from app.api.media_endpoints import router as media_router
from app.api.routes.assess import router as assess_router
from app.api.routes.audit import router as audit_router
from app.api.routes.auth import router as auth_router
from app.api.routes.cases import router as cases_router
from app.api.routes.config import router as config_router
from app.api.routes.health import router as health_router
from app.api.routes.synthetic import router as synthetic_router

router = APIRouter(prefix="/api", tags=["TrustX AI"])

router.include_router(health_router)
router.include_router(config_router)
router.include_router(auth_router)
router.include_router(cases_router)
router.include_router(assess_router)
router.include_router(audit_router)
router.include_router(synthetic_router)
router.include_router(media_router)
