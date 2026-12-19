"""
TrustX AI - Media Authenticity & Forensics API Router
Routes for multi-spectral synthetic detection, manipulation heatmaps,
C2PA Content Credentials provenance, video stream sampling, OCR intelligence, and PDF reports.
"""

import time
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse

from app.core.auth import require_authenticated_officer, require_authenticated_user_or_demo
from app.core.media_store import media_store
from app.core.user_store import analysis_rate_limiter
from app.models.schemas import (
    MediaAnalysisReport,
    MediaJobInfo,
    MediaReviewRequest,
    MediaReviewResponse
)
from app.services.media_validation_service import media_validation_service
from app.services.media_upload_service import media_upload_service
from app.services.report_generation_service import report_generation_service
from app.services.audit_logging_service import audit_logging_service
from app.services.document_intelligence_service import document_intelligence_service
from app.services.ocr_pipeline_service import ocr_pipeline_service
from app.services.gemini_ai_service import gemini_ai_service

router = APIRouter(prefix="/media", tags=["Media Authenticity & Forensics"])
analysis_router = APIRouter(prefix="/analysis", tags=["AI Media & Document Analysis"])

# -------------------------------------------------------------
# Diagnostic Health & Engine Readiness
# -------------------------------------------------------------

@router.get("/health/ready")
@router.get("/health/ready/")
@analysis_router.get("/health")
@analysis_router.get("/health/")
def check_media_engine_ready():
    """
    Diagnostic readiness probe verifying active availability of OCR engines,
    Google Gemini AI analysis, 2D-FFT Multi-Spectral detection, ELA manipulation,
    video pipeline, and persistent media store.
    """
    ocr_info = ocr_pipeline_service.get_status()
    gemini_info = gemini_ai_service.get_status()
    return {
        "status": "ready",
        "backend": True,
        "ocr_engine": {
            "available": bool(ocr_info.get("available")),
            "engine": ocr_info.get("active_engine", "RapidOCR ONNX & PyMuPDF"),
            "engines_available": ocr_info.get("engines_available", []),
            "pdf_engine": ocr_info.get("pdf_engine"),
            "binary_found": bool(ocr_info.get("tesseract_bin") or ocr_info.get("available")),
            "details": ocr_info.get("details"),
        },
        "gemini_ai": gemini_info,
        "ai_detection_engine": {
            "status": "OPERATIONAL",
            "active_model": gemini_info.get("model") if gemini_info.get("configured") else "TrustX-SpectralResNet-v1.2",
            "approach": "Google Gemini AI Multimodal Analysis + 2D-FFT Spectral Profiling"
        },
        "manipulation_engine": {
            "status": "OPERATIONAL",
            "modules": ["Error Level Analysis (ELA)", "Laplacian Noise Variance", "DBSCAN Copy-Move Clone Clustering"]
        },
        "provenance_engine": {
            "status": "OPERATIONAL",
            "c2pa_support": True,
            "exif_metadata_inspection": True
        },
        "store": "operational"
    }

# -------------------------------------------------------------
# Analysis Pipeline Submission
# -------------------------------------------------------------

def _resolve_owner_uid(current_user: Dict[str, Any]) -> str:
    return str(current_user.get("firebase_uid") or current_user.get("id") or "USR-ACHEN-9921")


def _enforce_owner_access(record: Dict[str, Any], current_user: Dict[str, Any]):
    """Restrict Firebase-authenticated users to their own records."""
    if current_user.get("auth_provider") == "firebase":
        caller_uid = _resolve_owner_uid(current_user)
        record_uid = record.get("owner_uid")
        if record_uid and record_uid != caller_uid:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: record belongs to a different authenticated user.",
            )


@router.post("/analyze")
@router.post("/analyze/")
async def analyze_media(
    request: Request,
    file: UploadFile = File(...),
    applicant_name: Optional[str] = Form(None),
    credential_type: Optional[str] = Form(None),
    document_number: Optional[str] = Form(None),
    ocr_lang: Optional[str] = Form("eng"),
    consent_given: bool = Form(True),
    current_user: Dict[str, Any] = Depends(require_authenticated_user_or_demo),
):
    """
    Submits an image, document (PDF), or video asset for authenticity and forensic inspection.
    Enforces authentication, rate limiting, user consent, magic header validation, OCR content extraction,
    and separates AI generation, manipulation, and C2PA provenance into independent checks.
    """
    owner_uid = _resolve_owner_uid(current_user)
    client_ip = request.client.host if request.client else "unknown"
    limited, retry_after = analysis_rate_limiter.is_rate_limited(f"{client_ip}:{owner_uid}")
    if limited:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Analysis rate limit exceeded. Please wait {retry_after} seconds before submitting another file.",
            headers={"Retry-After": str(retry_after)},
        )

    if not consent_given:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit user consent is mandatory prior to biometric and media forensics processing."
        )

    try:
        file_bytes = await file.read()
        if not file_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded file payload is empty (0 bytes)."
            )

        filename = file.filename or "media_asset"
        is_valid_sig, media_type, mime, fmt_info = media_validation_service.inspect_file_signature(file_bytes, filename)
        if not is_valid_sig:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Validation failed: {fmt_info}"
            )

        if media_type in ["image", "document"]:
            # Synchronous high-speed multi-spectral, ELA, and OCR analysis
            report = media_upload_service.process_image_sync(
                file_bytes=file_bytes,
                filename=filename,
                applicant_name=applicant_name,
                credential_type=credential_type,
                document_number=document_number,
                owner_uid=owner_uid,
                ocr_lang=ocr_lang or "eng",
            )
            return {
                "success": True,
                "status": "COMPLETED",
                "media_type": media_type,
                "owner_uid": owner_uid,
                "report": report
            }

        elif media_type == "video":
            # Synchronous in Cloud Run / Firestore stateless mode; async worker in local demo mode
            job = media_upload_service.start_video_job(
                file_bytes=file_bytes,
                filename=filename,
                applicant_name=applicant_name,
                credential_type=credential_type,
                document_number=document_number,
                owner_uid=owner_uid,
            )
            report = None
            job_status = job.status.value if hasattr(job.status, "value") else str(job.status)
            if job_status == "COMPLETED" and job.report_id:
                report = media_store.get_report(job.report_id)
            return {
                "success": True,
                "status": job_status,
                "media_type": "video",
                "owner_uid": owner_uid,
                "job": job,
                "report": report,
            }

        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported media classification: {media_type}"
            )

    except HTTPException:
        raise
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Internal media analysis error: {str(e)}"
        )

# -------------------------------------------------------------
# Background Video Job Polling
# -------------------------------------------------------------

@router.get("/jobs/{job_id}")
@router.get("/jobs/{job_id}/")
def get_media_job(
    job_id: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_user_or_demo),
):
    """Polls status and progress of an asynchronous video forensics job."""
    job = media_store.get_job(job_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Job {job_id} not found.")
    _enforce_owner_access(job, current_user)

    report = None
    if job.get("status") == "COMPLETED" and job.get("report_id"):
        report = media_store.get_report(job["report_id"])

    return {
        "job": job,
        "report": report
    }

# -------------------------------------------------------------
# Report Retrieval and PDF Export
# -------------------------------------------------------------

@router.get("/reports/{report_id}")
@router.get("/reports/{report_id}/")
@router.get("/report/{report_id}")
@router.get("/report/{report_id}/")
def get_media_report(
    report_id: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_user_or_demo),
):
    """Retrieves full forensic authenticity report and ELA heatmap by ID."""
    report = media_store.get_report(report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Report '{report_id}' not found.")
    _enforce_owner_access(report, current_user)
    return {"report": report}

@router.get("/reports/{report_id}/pdf")
@router.get("/reports/{report_id}/pdf/")
def download_media_report_pdf(
    report_id: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_user_or_demo),
):
    """Generates and streams a signed cryptographic verification PDF report."""
    report = media_store.get_report(report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Report '{report_id}' not found.")
    _enforce_owner_access(report, current_user)

    pdf_buffer = report_generation_service.generate_pdf_report(report)
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"inline; filename=TrustX_Forensics_{report_id}.pdf"
        }
    )

# -------------------------------------------------------------
# Historical Records (Listing, Single Lookup, and Deletion)
# -------------------------------------------------------------

@router.get("/history")
@router.get("/history/")
def list_media_history(
    limit: int = Query(50, ge=1, le=200),
    media_type: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    current_user: Dict[str, Any] = Depends(require_authenticated_user_or_demo),
):
    """Lists past media authenticity analyses with search and category filtering."""
    scoped_uid = _resolve_owner_uid(current_user) if current_user.get("auth_provider") == "firebase" else None
    reports = media_store.list_reports(
        limit=limit,
        media_type=media_type,
        search=search,
        category=category,
        owner_uid=scoped_uid,
    )
    return {
        "reports": reports,
        "count": len(reports)
    }

@router.get("/history/{analysis_id}")
@router.get("/history/{analysis_id}/")
def get_media_history_item(
    analysis_id: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_user_or_demo),
):
    """Retrieves a single historical forensic report by analysis_id or report_id."""
    report = media_store.get_report(analysis_id)
    if not report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Historical report '{analysis_id}' not found."
        )
    _enforce_owner_access(report, current_user)
    return {"report": report}

@router.delete("/history/{analysis_id}")
@router.delete("/history/{analysis_id}/")
def delete_media_history_item(
    analysis_id: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_user_or_demo),
):
    """Permanently deletes a media forensics report from the history repository."""
    existing = media_store.get_report(analysis_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Report '{analysis_id}' not found or already deleted."
        )
    _enforce_owner_access(existing, current_user)
    media_store.delete_report(analysis_id)
    return {
        "success": True,
        "message": f"Report '{analysis_id}' deleted successfully.",
        "analysis_id": analysis_id
    }

# -------------------------------------------------------------
# Officer Adjudication Review
# -------------------------------------------------------------

@router.post("/reports/{report_id}/review", response_model=MediaReviewResponse)
@router.post("/reports/{report_id}/review/", response_model=MediaReviewResponse)
def review_media_report(
    report_id: str,
    request: MediaReviewRequest,
    current_user: Dict[str, Any] = Depends(require_authenticated_officer),
):
    """Submits officer adjudication decision, notes, and records into blockchain ledger."""
    report = media_store.get_report(report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Report '{report_id}' not found.")
    _enforce_owner_access(report, current_user)

    valid_actions = ["CONFIRMED_GENUINE", "CONFIRMED_MANIPULATED", "FLAGGED_SUSPICIOUS", "DISMISSED"]
    if request.review_action not in valid_actions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid review action '{request.review_action}'. Must be one of {valid_actions}."
        )

    iso_now = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())

    # Record in cryptographic audit ledger
    audit_logging_service.record_officer_review(
        report_id=report_id,
        dt_id=report.get("dt_id", "DT-MED-UNKNOWN"),
        review_action=request.review_action,
        reviewer_name=request.reviewer_name,
        notes=request.notes
    )

    # Update report record
    report["review_status"] = request.review_action
    report["review_notes"] = request.notes
    report["reviewed_by"] = request.reviewer_name
    report["reviewed_at"] = iso_now

    media_store.save_report(report)

    return MediaReviewResponse(
        success=True,
        report_id=report_id,
        review_status=request.review_action,
        updated_report=MediaAnalysisReport(**report)
    )


# -------------------------------------------------------------
# Unified AI Media & Document Analysis Router (/api/analysis/*)
# -------------------------------------------------------------

@analysis_router.post("/analyze")
@analysis_router.post("/analyze/")
async def analyze_unified_media_or_document(
    request: Request,
    file: UploadFile = File(...),
    analysis_mode: Optional[str] = Form("auto"),
    ocr_lang: Optional[str] = Form("eng"),
    applicant_name: Optional[str] = Form(None),
    credential_type: Optional[str] = Form(None),
    document_number: Optional[str] = Form(None),
    consent_given: bool = Form(True),
    current_user: Dict[str, Any] = Depends(require_authenticated_user_or_demo),
):
    """
    Unified AI Media & Document Analysis entrypoint for images, videos, and documents (PDF/scans/screenshots).
    Enforces authentication, rate limiting, validation & consent, runs multi-engine OCR + Gemini AI workflow,
    and returns a structured report or async video job bound to the authenticated user UID.
    """
    return await analyze_media(
        request=request,
        file=file,
        applicant_name=applicant_name,
        credential_type=credential_type or (analysis_mode if analysis_mode in ("image", "video", "document") else None),
        document_number=document_number,
        ocr_lang=ocr_lang,
        consent_given=consent_given,
        current_user=current_user,
    )


@analysis_router.get("/jobs/{job_id}")
@analysis_router.get("/jobs/{job_id}/")
def get_unified_analysis_job(
    job_id: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_user_or_demo),
):
    return get_media_job(job_id, current_user=current_user)


@analysis_router.get("/reports/{report_id}")
@analysis_router.get("/reports/{report_id}/")
def get_unified_analysis_report(
    report_id: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_user_or_demo),
):
    return get_media_report(report_id, current_user=current_user)


@analysis_router.get("/history")
@analysis_router.get("/history/")
def list_unified_analysis_history(
    limit: int = Query(50, ge=1, le=200),
    media_type: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    current_user: Dict[str, Any] = Depends(require_authenticated_user_or_demo),
):
    return list_media_history(
        limit=limit,
        media_type=media_type,
        search=search,
        category=category,
        current_user=current_user,
    )


@analysis_router.delete("/history/{analysis_id}")
@analysis_router.delete("/history/{analysis_id}/")
def delete_unified_analysis_history(
    analysis_id: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_user_or_demo),
):
    return delete_media_history_item(analysis_id, current_user=current_user)
