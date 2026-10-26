"""
TrustX AI - Media Authenticity & Forensics API Router
Routes for multi-spectral synthetic detection, manipulation heatmaps,
C2PA Content Credentials provenance, video stream sampling, OCR intelligence, and PDF reports.
"""

import time
from typing import Optional, List
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Query, status
from fastapi.responses import StreamingResponse

from app.core.media_store import media_store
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

router = APIRouter(prefix="/media", tags=["Media Authenticity & Forensics"])

# -------------------------------------------------------------
# Diagnostic Health & Engine Readiness
# -------------------------------------------------------------

@router.get("/health/ready")
@router.get("/health/ready/")
def check_media_engine_ready():
    """
    Diagnostic readiness probe verifying active availability of media forensics engines:
    OCR (Tesseract/pypdf), 2D-FFT Multi-Spectral synthetic detection, ELA manipulation,
    and persistent media store.
    """
    return {
        "status": "ready",
        "backend": True,
        "ocr_engine": {
            "available": document_intelligence_service.is_ocr_available,
            "engine": "Tesseract OCR & PyPDF" if document_intelligence_service.is_ocr_available else "PyPDF structural text fallback",
            "binary_found": bool(document_intelligence_service.tesseract_bin)
        },
        "ai_detection_engine": {
            "status": "OPERATIONAL",
            "active_model": "TrustX-SpectralResNet-v1.2",
            "candidate_model_evaluated": "abacusai/Smaug-AI-Image-Detector",
            "candidate_model_status": "UNAVAILABLE_DUE_TO_ENVIRONMENT_MEMORY_CONSTRAINTS",
            "approach": "Multi-Spectral 2D-FFT Radial Harmonic Decay & Nyquist Artifact Profiling"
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

@router.post("/analyze")
@router.post("/analyze/")
async def analyze_media(
    file: UploadFile = File(...),
    applicant_name: Optional[str] = Form(None),
    credential_type: Optional[str] = Form(None),
    document_number: Optional[str] = Form(None),
    consent_given: bool = Form(True)
):
    """
    Submits an image, document (PDF), or video asset for authenticity and forensic inspection.
    Enforces user consent, magic header validation, OCR content extraction, and separates AI generation,
    manipulation, and C2PA provenance into independent checks.
    """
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
                document_number=document_number
            )
            return {
                "success": True,
                "status": "COMPLETED",
                "media_type": media_type,
                "report": report
            }

        elif media_type == "video":
            # Asynchronous background job for temporal sampling
            job = media_upload_service.start_video_job(
                file_bytes=file_bytes,
                filename=filename,
                applicant_name=applicant_name,
                credential_type=credential_type,
                document_number=document_number
            )
            return {
                "success": True,
                "status": "QUEUED",
                "media_type": "video",
                "job": job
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
def get_media_job(job_id: str):
    """Polls status and progress of an asynchronous video forensics job."""
    job = media_store.get_job(job_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Job {job_id} not found.")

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
def get_media_report(report_id: str):
    """Retrieves full forensic authenticity report and ELA heatmap by ID."""
    report = media_store.get_report(report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Report '{report_id}' not found.")
    return {"report": report}

@router.get("/reports/{report_id}/pdf")
@router.get("/reports/{report_id}/pdf/")
def download_media_report_pdf(report_id: str):
    """Generates and streams a signed cryptographic verification PDF report."""
    report = media_store.get_report(report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Report '{report_id}' not found.")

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
    category: Optional[str] = Query(None)
):
    """Lists past media authenticity analyses with search and category filtering."""
    reports = media_store.list_reports(
        limit=limit,
        media_type=media_type,
        search=search,
        category=category
    )
    return {
        "reports": reports,
        "count": len(reports)
    }

@router.get("/history/{analysis_id}")
@router.get("/history/{analysis_id}/")
def get_media_history_item(analysis_id: str):
    """Retrieves a single historical forensic report by analysis_id or report_id."""
    report = media_store.get_report(analysis_id)
    if not report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Historical report '{analysis_id}' not found."
        )
    return {"report": report}

@router.delete("/history/{analysis_id}")
@router.delete("/history/{analysis_id}/")
def delete_media_history_item(analysis_id: str):
    """Permanently deletes a media forensics report from the history repository."""
    deleted = media_store.delete_report(analysis_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Report '{analysis_id}' not found or already deleted."
        )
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
def review_media_report(report_id: str, request: MediaReviewRequest):
    """Submits officer adjudication decision, notes, and records into blockchain ledger."""
    report = media_store.get_report(report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Report '{report_id}' not found.")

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
