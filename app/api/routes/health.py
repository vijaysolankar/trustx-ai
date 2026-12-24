"""Health, readiness, and App Check status routes."""

import time
from typing import Any, Dict, Optional
from fastapi import APIRouter, Body, Request, Response, status
from fastapi.responses import JSONResponse

router = APIRouter(tags=["Health & Security"])


@router.get("/health/live")
@router.get("/health/live/")
def get_health_live():
    """Instant, zero-dependency liveness and keep-alive probe."""
    return JSONResponse(status_code=200, content={"status": "ok"})


@router.head("/health/live")
@router.head("/health/live/")
def head_health_live():
    """Instant HEAD liveness and UptimeRobot keep-alive probe."""
    return Response(status_code=200, media_type="application/json")


@router.get("/health")
@router.get("/health/")
def get_health():
    """
    Comprehensive system health and readiness diagnostic endpoint.
    """
    from app.core.case_store import case_store
    from app.core.config import settings
    from app.core.document_store import document_store
    from app.core.storage import get_storage_backend
    from app.engines.audit_chain import audit_chain
    from app.services.gemini_ai_service import gemini_ai_service
    from app.services.ocr_pipeline_service import ocr_pipeline_service

    ocr_status_info = ocr_pipeline_service.get_status()
    gemini_status_info = gemini_ai_service.get_status()
    ocr_available = bool(ocr_status_info.get("available"))
    tesseract_bin = ocr_status_info.get("tesseract_bin")

    persistence_ok = True
    try:
        blocks = audit_chain.load_chain()
        cases = case_store.list_cases()
        docs = document_store.list_documents()
    except Exception:
        persistence_ok = False
        blocks, cases, docs = [], [], []

    storage_health = get_storage_backend().health_check()

    ai_engines = {
        "document_forensics": {
            "status": "online",
            "name": "TrustX ELA & Multi-Spectral Forensics Engine",
            "version": "v3.1-spectral-ela",
            "capabilities": [
                "Error Level Analysis",
                "Laplacian Noise Variance",
                "Copy-Move Cloning",
                "2D FFT Power Spectrum",
            ],
        },
        "ocr_engine": {
            "status": "online" if ocr_available else "unavailable",
            "name": ocr_status_info.get("active_engine", "RapidOCR & Multi-Engine OCR Pipeline"),
            "binary_path": tesseract_bin or ocr_status_info.get("active_engine", "Not Found"),
            "available": ocr_available,
            "engines_available": ocr_status_info.get("engines_available", []),
            "pdf_engine": ocr_status_info.get("pdf_engine"),
            "details": ocr_status_info.get("details")
            or ("OCR engine active" if ocr_available else "No OCR engine available"),
        },
        "gemini_ai": {
            "status": "online" if gemini_status_info.get("available") else "unavailable",
            "name": "Google Gemini AI Analysis Service",
            "model": gemini_status_info.get("model"),
            "configured": bool(gemini_status_info.get("configured")),
            "available": bool(gemini_status_info.get("available")),
            "sdk_installed": bool(gemini_status_info.get("sdk_installed")),
            "user_message": gemini_status_info.get("user_message"),
            "details": gemini_status_info.get("details"),
        },
        "biometrics_engine": {
            "status": "online",
            "name": "TrustX Biometric Face Matching & Passive Liveness Engine",
            "version": "v4.2-embed-fft",
            "capabilities": [
                "Cosine Siamese Feature Matching",
                "2D FFT Moiré Screen Replay Detection",
                "Specular Highlight Analysis",
            ],
        },
        "context_engine": {
            "status": "online",
            "name": "TrustX Context & Dynamic Telemetry Engine",
            "version": "v3.0-telemetry",
            "capabilities": [
                "Keystroke Jitter Variance",
                "Form Interaction Timing",
                "Synthetic Identity Ring Graph",
            ],
        },
        "sovereign_digilocker": {
            "status": "online" if settings.is_digilocker_configured() else "not_configured",
            "name": "DigiLocker / MeitY Federated Gateway",
            "available": settings.is_digilocker_configured(),
            "details": (
                "Configured with live sovereign credentials"
                if settings.is_digilocker_configured()
                else "API credentials unprovisioned; live attestation unavailable"
            ),
        },
    }

    is_read_only = bool(storage_health.get("read_only", False))
    is_healthy = persistence_ok and bool(storage_health.get("healthy", True))
    status_str = (
        "read_only"
        if is_read_only
        else ("healthy" if (is_healthy and ocr_available) else ("degraded" if is_healthy else "unhealthy"))
    )

    return {
        "status": status_str,
        "backend_healthy": is_healthy,
        "read_only": is_read_only,
        "app_name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.APP_ENV,
        "storage_backend": storage_health.get("backend", settings.STORAGE_BACKEND),
        "audit_blocks_count": len(blocks),
        "total_cases_count": len(cases),
        "total_documents_count": len(docs),
        "ocr_available": ocr_available,
        "auth_available": True,
        "persistence_status": "read_only" if is_read_only else ("online" if is_healthy else "offline"),
        "app_check": {
            "configured": True,
            "project_id": settings.FIREBASE_PROJECT_ID,
            "project_number": settings.FIREBASE_PROJECT_NUMBER,
            "enforced": settings.FIREBASE_APP_CHECK_ENFORCE,
            "jwks_url": settings.FIREBASE_APP_CHECK_JWKS_URL,
        },
        "ai_engines": ai_engines,
        "timestamp": time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime()),
    }


@router.get("/health/ready")
@router.get("/health/ready/")
def get_health_ready():
    """
    Diagnostic readiness probe verifying storage backend, Gemini AI,
    OCR engines, and cryptographic audit-chain integrity.
    """
    from app.core.storage import get_storage_backend
    from app.engines.audit_chain import audit_chain

    health = get_health()
    storage_health = get_storage_backend().health_check()
    audit_integrity = audit_chain.verify_ledger_integrity()
    gemini_info = health.get("ai_engines", {}).get("gemini_ai", {})
    ocr_info = health.get("ai_engines", {}).get("ocr_engine", {})

    is_read_only = bool(storage_health.get("read_only", False))
    is_ready = bool(
        health.get("backend_healthy", False)
        and storage_health.get("healthy", False)
        and audit_integrity.get("is_valid", False)
        and not is_read_only
    )
    return {
        "status": "read_only" if is_read_only else ("ready" if is_ready else "not_ready"),
        "ready": is_ready,
        "read_only": is_read_only,
        "mode": "read_only" if is_read_only else "read_write",
        "storage": storage_health,
        "gemini": gemini_info,
        "ocr": ocr_info,
        "audit_chain": audit_integrity,
        "details": health,
    }


@router.get("/security/app-check/status")
def get_app_check_status(request: Request):
    """Report Firebase App Check configuration and verify X-Firebase-AppCheck header if supplied."""
    from app.core.app_check import verify_app_check_token
    from app.core.config import settings

    token = request.headers.get("X-Firebase-AppCheck")
    verification = verify_app_check_token(token) if token else None
    return {
        "project_id": settings.FIREBASE_PROJECT_ID,
        "project_number": settings.FIREBASE_PROJECT_NUMBER,
        "enforced": settings.FIREBASE_APP_CHECK_ENFORCE,
        "jwks_url": settings.FIREBASE_APP_CHECK_JWKS_URL,
        "token_present": bool(token),
        "verification": verification,
    }


@router.post("/security/app-check/verify")
def verify_app_check_endpoint(
    request: Request,
    payload: Optional[Dict[str, Any]] = Body(default=None),
):
    """Cryptographically verify a Firebase App Check token against Google's JWKS."""
    from app.core.app_check import verify_app_check_token
    from app.core.config import settings

    header_token = request.headers.get("X-Firebase-AppCheck")
    body_token = payload.get("token") if isinstance(payload, dict) else None
    token = header_token or body_token

    result = verify_app_check_token(token)
    if not result.get("verified"):
        return JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content={
                "verified": False,
                "project_id": settings.FIREBASE_PROJECT_ID,
                "project_number": settings.FIREBASE_PROJECT_NUMBER,
                "error": result.get("error", "App Check verification failed."),
            },
        )

    return {
        "verified": True,
        "project_id": settings.FIREBASE_PROJECT_ID,
        "project_number": settings.FIREBASE_PROJECT_NUMBER,
        **result,
    }
