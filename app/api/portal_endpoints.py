"""
TrustX AI - Applicant Portal, Verification Workflow, TID/Token & Certificate Endpoints
Separates Applicant self-service routes from Officer/Reviewer adjudication routes
with strict Firebase/JWT RBAC enforcement.
"""

import hashlib
import html
import io
import json
import os
import re
import time
import uuid
from typing import Any, Dict, List, Optional
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import HTMLResponse, StreamingResponse
from PIL import Image
import pypdf

from app.core.auth import (
    get_current_user,
    require_authenticated_applicant,
    require_strict_officer,
)
from app.core.blob_storage import get_blob_storage
from app.core.case_store import case_store
from app.core.config import settings
from app.core.file_security import (
    file_owner_registry,
    generate_secure_filename,
    sanitize_image_to_bytes,
    validate_upload_payload,
)
from app.core.rate_limiter import create_rate_limiter
from app.core.security import calculate_sha256
from app.core.user_store import RateLimiter, user_store
from app.core.verification_store import mask_document_number, verification_store
from app.engines.audit_chain import audit_chain
from app.engines.biometric_engine import biometric_engine
from app.engines.context_engine import context_engine
from app.engines.doc_forensics import doc_forensics_engine
from app.engines.fusion_engine import trust_fusion_engine
from app.engines.identity_verification_engine import identity_verification_engine
from app.models.schemas import (
    ApplicantVerificationPublicView,
    ApplicantVerificationStatus,
    BiometricResult,
    CaseRecord,
    ContextualRiskResult,
    DocumentForensicsResult,
    FirebaseSyncRequest,
    OfficerVerificationView,
    PublicTokenVerificationResponse,
    ReviewAction,
    UserResponse,
    VerificationDraftRequest,
    VerificationReviewUpdateRequest,
    VerificationRevokeRequest,
)
from app.services.certificate_pdf_service import certificate_pdf_service
from app.services.email_service import email_service


portal_router = APIRouter(prefix="/api", tags=["Applicant Portal & Verification"])
share_router = APIRouter(tags=["Share Previews"])
_public_verify_limiter = create_rate_limiter(
    max_attempts=60, window_seconds=60, lockout_seconds=60, namespace="trustx:public_verify"
)


def _safe_extract_ocr_summary(id_result, doc_result) -> Dict[str, Any]:
    """Build applicant-safe OCR & document analysis summary without internal fraud heuristics."""
    fields_summary = {}
    for item in getattr(id_result, "field_results", []) or []:
        fields_summary[item.field_name] = {
            "expected": item.expected_value,
            "observed": item.observed_value,
            "status": item.match_status.value if hasattr(item.match_status, "value") else str(item.match_status),
        }
    return {
        "document_authenticity_verdict": id_result.dimensions.document_forensic_verdict,
        "consistency_verdict": id_result.dimensions.consistency_verdict,
        "overall_field_match_rate": round(float(id_result.overall_field_match_rate or 0.0), 1),
        "matched_fields": id_result.matched_fields_count,
        "total_fields_checked": id_result.total_fields_checked,
        "mismatched_fields": id_result.mismatched_fields_count,
        "fields": fields_summary,
        "image_quality_verdict": (id_result.image_quality or {}).get("quality_verdict", "Checked"),
        "ela_checked": True,
        "tamper_indicator": bool(getattr(doc_result, "ela_anomaly_detected", False)),
    }


def _safe_consistency_checks(id_result) -> List[Dict[str, Any]]:
    checks = []
    for item in getattr(id_result, "field_results", []) or []:
        checks.append(
            {
                "field_name": item.field_name,
                "expected_value": item.expected_value,
                "observed_value": item.observed_value,
                "match_status": item.match_status.value if hasattr(item.match_status, "value") else str(item.match_status),
                "explanation": item.explanation,
            }
        )
    return checks


@portal_router.post("/auth/sync-firebase", response_model=UserResponse)
def sync_firebase_user(
    req: FirebaseSyncRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """
    Persist/resolve a Firebase Auth user's role in backend user_store.
    Prevents existing Applicant accounts from self-escalating to Officer roles.
    """
    uid = current_user.get("firebase_uid") or current_user.get("id")
    email = current_user.get("email") or ""
    full_name = req.full_name or current_user.get("full_name") or "TrustX User"
    existing = user_store.get_by_firebase_uid(uid) or (user_store.get_by_email(email) if email else None)
    was_new = existing is None

    synced = user_store.upsert_firebase_user(
        firebase_uid=uid,
        email=email,
        full_name=full_name,
        requested_role=None,
        allow_create=True,
    )
    if not synced:
        raise HTTPException(status_code=500, detail="Unable to synchronize user profile.")

    if was_new and email:
        email_service.send_event_email(
            event_type="account_registration",
            recipient_email=email,
            applicant_name=synced["full_name"],
            applicant_uid=synced["id"],
            tid=synced.get("tid"),
            verification_status="Registered",
            extra_details={"Portal Role": synced["role"], "Account ID": synced["badge_id"]},
        )

    return UserResponse(**synced)


@portal_router.get("/applicant/verifications", response_model=List[ApplicantVerificationPublicView])
def list_my_verifications(
    current_user: Dict[str, Any] = Depends(require_authenticated_applicant),
):
    """List verification applications belonging strictly to the authenticated applicant."""
    records = verification_store.list_for_applicant(current_user["id"])
    return [verification_store.to_applicant_view(r) for r in records]


@portal_router.get("/applicant/verifications/{application_id}", response_model=ApplicantVerificationPublicView)
def get_my_verification(
    application_id: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_applicant),
):
    """Retrieve a single applicant-owned verification record without internal reviewer data."""
    rec = verification_store.get_by_application_id(application_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Verification application not found.")
    if rec.get("applicant_uid") != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied: application belongs to another user.")
    return verification_store.to_applicant_view(rec)


@portal_router.post("/applicant/verifications/draft", response_model=ApplicantVerificationPublicView)
def save_applicant_draft(
    req: VerificationDraftRequest,
    current_user: Dict[str, Any] = Depends(require_authenticated_applicant),
):
    """Create or update a Draft verification application for the authenticated applicant."""
    if not req.applicant_name or len(req.applicant_name.strip()) < 2:
        raise HTTPException(status_code=400, detail="Applicant full name is required (min 2 characters).")
    if not req.document_number or len(req.document_number.strip()) < 4:
        raise HTTPException(status_code=400, detail="Document number is required (min 4 characters).")

    rec = verification_store.save_draft(
        applicant_uid=current_user["id"],
        applicant_email=current_user.get("email", ""),
        applicant_name=req.applicant_name,
        date_of_birth=req.date_of_birth,
        gender=req.gender,
        phone=req.phone,
        nationality=req.nationality,
        credential_type=req.credential_type,
        document_number=req.document_number,
        consent_given=req.consent_given,
        application_id=req.application_id,
    )
    return verification_store.to_applicant_view(rec)


@portal_router.post("/applicant/verifications/submit", response_model=ApplicantVerificationPublicView)
async def submit_applicant_verification(
    request: Request,
    document: UploadFile = File(..., description="Identity credential image or PDF"),
    selfie: UploadFile = File(..., description="Live selfie portrait image"),
    applicant_name: str = Form(...),
    date_of_birth: Optional[str] = Form(None),
    gender: Optional[str] = Form(None),
    phone: Optional[str] = Form(None),
    nationality: Optional[str] = Form(None),
    credential_type: str = Form("Aadhaar Card"),
    document_number: str = Form(...),
    consent_given: bool = Form(False),
    application_id: Optional[str] = Form(None),
    secondary_document: Optional[UploadFile] = File(None),
    client_ocr_json: Optional[str] = Form(None),
    keystroke_jitter_ms: Optional[float] = Form(55.0),
    is_pasted: Optional[bool] = Form(False),
    form_time_seconds: Optional[float] = Form(25.0),
    current_user: Dict[str, Any] = Depends(require_authenticated_applicant),
):
    """
    End-to-end applicant verification submission:
    1. Validates consent, personal info, and file signatures.
    2. Runs real OCR extraction, document forensics, face matching, passive liveness, and consistency checks.
    3. Generates unique collision-free TrustX ID (TID) & cryptographic verification token.
    4. Transitions application to Under Review (never auto-Verified without authorized officer approval).
    5. Dispatches official letterhead notification emails.
    """
    if not consent_given:
        raise HTTPException(
            status_code=400,
            detail="Explicit applicant consent is mandatory prior to identity verification.",
        )
    if not applicant_name.strip() or len(applicant_name.strip()) < 2:
        raise HTTPException(status_code=400, detail="Applicant full legal name is required.")
    if not document_number.strip() or len(document_number.strip()) < 4:
        raise HTTPException(status_code=400, detail="Document reference number is required.")

    doc_bytes = await document.read()
    selfie_bytes = await selfie.read()
    if not doc_bytes:
        raise HTTPException(status_code=400, detail="Document file payload is empty (0 bytes).")
    if not selfie_bytes:
        raise HTTPException(status_code=400, detail="Selfie portrait file payload is empty (0 bytes).")

    max_size = 25 * 1024 * 1024
    if len(doc_bytes) > max_size or len(selfie_bytes) > max_size:
        raise HTTPException(status_code=400, detail="Uploaded file exceeds 25MB limit.")

    doc_name = os.path.basename(document.filename or "document.jpg")
    selfie_name = os.path.basename(selfie.filename or "selfie.jpg")

    doc_mime, _ = validate_upload_payload(
        doc_bytes,
        document.filename,
        declared_content_type=document.content_type,
        allow_pdf=True,
        allow_video=False,
        max_bytes=max_size,
        label="Document",
    )
    validate_upload_payload(
        selfie_bytes,
        selfie.filename,
        declared_content_type=selfie.content_type,
        allow_pdf=False,
        allow_video=False,
        max_bytes=max_size,
        label="Selfie",
    )

    is_pdf = doc_mime == "application/pdf"
    doc_text_extracted = ""
    if is_pdf:
        struct_data, _pdf_findings, extracted_img = doc_forensics_engine.analyze_pdf_structure(doc_bytes)
        try:
            reader = pypdf.PdfReader(io.BytesIO(doc_bytes))
            for page in reader.pages:
                pt = page.extract_text()
                if pt:
                    doc_text_extracted += "\n" + pt
        except Exception:
            pass
        doc_img = extracted_img if extracted_img else Image.new("RGB", (640, 480), color=(245, 248, 252))
    else:
        struct_data = {}
        doc_img = Image.open(io.BytesIO(doc_bytes)).convert("RGB")

    # Incorporate client-side OCR text if PDF/image had low native text
    if client_ocr_json:
        try:
            parsed_ocr = json.loads(client_ocr_json)
            client_text = str(parsed_ocr.get("text") or "").strip()
            if client_text and not doc_text_extracted.strip():
                doc_text_extracted = client_text
        except Exception:
            pass

    selfie_img = Image.open(io.BytesIO(selfie_bytes)).convert("RGB")

    secondary_img = None
    sec_text_extracted = ""
    if secondary_document:
        sec_bytes = await secondary_document.read()
        if sec_bytes:
            sec_mime, _ = validate_upload_payload(
                sec_bytes,
                secondary_document.filename,
                declared_content_type=secondary_document.content_type,
                allow_pdf=True,
                allow_video=False,
                max_bytes=max_size,
                label="Secondary document",
            )
            is_sec_pdf = sec_mime == "application/pdf"
            if is_sec_pdf:
                _, _, sec_extracted = doc_forensics_engine.analyze_pdf_structure(sec_bytes)
                try:
                    reader = pypdf.PdfReader(io.BytesIO(sec_bytes))
                    for page in reader.pages:
                        pt = page.extract_text()
                        if pt:
                            sec_text_extracted += "\n" + pt
                except Exception:
                    pass
                secondary_img = sec_extracted or Image.new("RGB", (640, 480), color=(245, 248, 252))
            else:
                secondary_img = Image.open(io.BytesIO(sec_bytes)).convert("RGB")

    # Create or load draft record
    draft = verification_store.save_draft(
        applicant_uid=current_user["id"],
        applicant_email=current_user.get("email", ""),
        applicant_name=applicant_name,
        date_of_birth=date_of_birth,
        gender=gender,
        phone=phone,
        nationality=nationality,
        credential_type=credential_type,
        document_number=document_number,
        consent_given=consent_given,
        application_id=application_id,
    )
    app_id = draft["application_id"]
    case_id = draft.get("case_id") or f"CASE-{uuid.uuid4().hex[:8].upper()}"
    now_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())

    # Save EXIF-stripped artifacts with unguessable filenames to persistent blob storage
    doc_filename = generate_secure_filename("doc", ".jpg")
    selfie_filename = generate_secure_filename("selfie", ".jpg")
    blob = get_blob_storage()
    blob.save_bytes(
        "uploads",
        doc_filename,
        sanitize_image_to_bytes(doc_img, "JPEG", quality=95),
        content_type="image/jpeg",
        owner_uid=current_user["id"],
    )
    blob.save_bytes(
        "uploads",
        selfie_filename,
        sanitize_image_to_bytes(selfie_img, "JPEG", quality=95),
        content_type="image/jpeg",
        owner_uid=current_user["id"],
    )
    file_owner_registry.register(doc_filename, current_user["id"])
    file_owner_registry.register(selfie_filename, current_user["id"])
    doc_url = f"/api/files/uploads/{doc_filename}"
    selfie_url = f"/api/files/uploads/{selfie_filename}"

    # 1. Document Forensics
    doc_data = doc_forensics_engine.analyze_document(doc_img)
    if is_pdf and struct_data.get("digital_signature_present"):
        doc_data["findings"].append("Cryptographic PKCS#7 / ByteRange digital signature verified in PDF structure.")
        doc_data["tamper_risk_score"] = min(doc_data["tamper_risk_score"], 15.0)
    doc_result = DocumentForensicsResult(**doc_data)

    # 2. Biometric Match & Passive Liveness
    bio_data = biometric_engine.evaluate_biometrics(doc_img, selfie_img)
    bio_result = BiometricResult(**bio_data)

    # 3. Context Telemetry
    client_ip = request.client.host if request.client else "127.0.0.1"
    client_ua = request.headers.get("user-agent", "Mozilla/5.0")
    ctx_data = context_engine.evaluate_context(
        ip_address=client_ip,
        user_agent=client_ua,
        keystroke_jitter_ms=keystroke_jitter_ms or 55.0,
        is_pasted=bool(is_pasted),
        form_time_seconds=form_time_seconds or 25.0,
        document_number=document_number,
        applicant_name=applicant_name,
    )
    ctx_result = ContextualRiskResult(**ctx_data)

    # 4. Real OCR & Cross-Field Consistency Check
    id_result = identity_verification_engine.verify_identity(
        claimed_name=applicant_name,
        credential_type=credential_type,
        claimed_document_number=document_number,
        doc_image=doc_img,
        selfie_image=selfie_img,
        claimed_dob=date_of_birth,
        claimed_gender=gender,
        consent_given=consent_given,
        secondary_image=secondary_img,
        digilocker_data=None,
        case_id=case_id,
        doc_pdf_bytes=doc_bytes if is_pdf else None,
        doc_text_override=doc_text_extracted if doc_text_extracted.strip() else None,
        secondary_text_override=sec_text_extracted if secondary_document else None,
    )

    # 5. Allocate Unique TrustX ID (TID) and Cryptographic Verification Token
    ids_pair = verification_store.allocate_tid_and_token(
        application_id=app_id,
        applicant_uid=current_user["id"],
        applicant_name=applicant_name.strip(),
        credential_type=credential_type,
        status=ApplicantVerificationStatus.UNDER_REVIEW,
        existing_tid=draft.get("tid"),
    )
    tid = ids_pair["tid"]
    token_id = ids_pair["token_id"]
    user_store.update_user_tid(current_user["id"], tid)

    # 6. Audit Ledger Block
    doc_hash = calculate_sha256(doc_bytes)
    selfie_hash = calculate_sha256(selfie_bytes)
    audit_block = audit_chain.record_event(
        event_type="APPLICANT_VERIFICATION_SUBMITTED",
        case_id=case_id,
        payload={
            "application_id": app_id,
            "tid": tid,
            "token_id": token_id,
            "applicant_uid": current_user["id"],
            "doc_hash": doc_hash,
            "selfie_hash": selfie_hash,
            "field_match_rate": id_result.overall_field_match_rate,
        },
        details={
            "credential_type": credential_type,
            "liveness_verdict": bio_result.passive_liveness_verdict,
            "consistency_verdict": id_result.dimensions.consistency_verdict,
        },
    )

    # 7. Multi-modal fusion & linked officer CaseRecord
    assessment = trust_fusion_engine.fuse_assessments(
        case_id=case_id,
        timestamp=now_iso,
        doc_result=doc_result,
        bio_result=bio_result,
        ctx_result=ctx_result,
        audit_hash=audit_block.block_hash,
        identity_result=id_result,
    )
    case = CaseRecord(
        case_id=case_id,
        dt_id=tid,
        created_at=now_iso,
        applicant_name=applicant_name.strip(),
        credential_type=credential_type,
        status=ReviewAction.PENDING,
        assessment=assessment,
        identity_verification=id_result,
        document_image_url=doc_url,
        selfie_image_url=selfie_url,
        owner_uid=current_user["id"],
    )
    case_store.save_case(case)

    # 8. Derive honest stage statuses (never auto-Verified without officer approval)
    if id_result.mismatched_fields_count > 0:
        doc_verif_status = "Discrepancy Detected"
    elif id_result.matched_fields_count > 0:
        doc_verif_status = "Consistent"
    else:
        doc_verif_status = "OCR Extracted"

    if bio_result.is_poor_quality:
        selfie_live_status = "Inconclusive"
    elif bio_result.liveness_status == "PASSED" and bio_result.biometric_match_status == "PASSED":
        selfie_live_status = "Passed"
    elif bio_result.liveness_status == "FAILED":
        selfie_live_status = "Failed"
    else:
        selfie_live_status = "Inconclusive"

    draft.update(
        {
            "case_id": case_id,
            "tid": tid,
            "token_id": token_id,
            "status": ApplicantVerificationStatus.UNDER_REVIEW.value,
            "document_verification_status": doc_verif_status,
            "selfie_liveness_status": selfie_live_status,
            "reviewer_status": "Pending Officer Review",
            "applicant_feedback": None,
            "ocr_summary": _safe_extract_ocr_summary(id_result, doc_result),
            "consistency_checks": _safe_consistency_checks(id_result),
            "forensic_summary": {
                "digital_trust_score": assessment.digital_trust_score,
                "risk_tier": assessment.risk_tier.value,
                "tamper_risk_score": doc_result.tamper_risk_score,
                "biometric_match_confidence": bio_result.biometric_match_confidence,
                "liveness_verdict": bio_result.passive_liveness_verdict,
                "audit_hash": audit_block.block_hash,
            },
            "document_filename": doc_name,
            "selfie_filename": selfie_name,
            "submitted_at": draft.get("submitted_at") or now_iso,
            "updated_at": now_iso,
        }
    )
    saved = verification_store.upsert_record(draft)

    # 9. Dispatch official letterhead emails
    recipient_email = current_user.get("email") or ""
    if recipient_email:
        email_service.send_event_email(
            event_type="verification_submitted",
            recipient_email=recipient_email,
            applicant_name=applicant_name.strip(),
            applicant_uid=current_user["id"],
            tid=tid,
            application_id=app_id,
            verification_status=ApplicantVerificationStatus.UNDER_REVIEW.value,
            extra_details={
                "Verification Token ID": token_id,
                "Credential Type": credential_type,
                "Document Check": doc_verif_status,
                "Selfie & Liveness": selfie_live_status,
            },
        )
        email_service.send_event_email(
            event_type="document_verification_update",
            recipient_email=recipient_email,
            applicant_name=applicant_name.strip(),
            applicant_uid=current_user["id"],
            tid=tid,
            application_id=app_id,
            verification_status=doc_verif_status,
            extra_details={
                "OCR Consistency": id_result.dimensions.consistency_verdict,
                "Fields Matched": f"{id_result.matched_fields_count}/{id_result.total_fields_checked}",
            },
        )

    return verification_store.to_applicant_view(saved)


@portal_router.get("/applicant/verifications/{application_id}/certificate/pdf")
def download_applicant_certificate_pdf(
    application_id: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_applicant),
):
    """
    Generate and stream the Official DIGITAL IDENTITY VERIFICATION CERTIFICATE PDF.
    Strictly permitted ONLY for the owning applicant after authorized Officer approval (status == Verified).
    """
    rec = verification_store.get_by_application_id(application_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Verification application not found.")
    if rec.get("applicant_uid") != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied: certificate belongs to another user.")
    if rec.get("status") != ApplicantVerificationStatus.VERIFIED.value or not rec.get("certificate_id"):
        raise HTTPException(
            status_code=403,
            detail="Verification certificate is unavailable until an authorized officer approves your verification.",
        )

    cert = verification_store.get_certificate_by_application(application_id)
    if not cert or cert.revoked:
        raise HTTPException(status_code=404, detail="Issued certificate record not found or revoked.")

    audit_chain.record_event(
        event_type="CERTIFICATE_PDF_DOWNLOADED",
        case_id=rec.get("case_id") or application_id,
        payload={
            "application_id": application_id,
            "certificate_id": cert.certificate_id,
            "tid": cert.tid,
            "downloaded_by": current_user["id"],
        },
        details={"role": current_user.get("role", "Applicant")},
    )

    pdf_buf = certificate_pdf_service.generate_certificate_pdf(cert)
    filename = f"TrustX_Certificate_{cert.tid}_{cert.certificate_id}.pdf"
    return StreamingResponse(
        pdf_buf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@portal_router.get("/notifications/emails")
def list_my_emails(
    limit: int = Query(25, ge=1, le=100),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Return official letterhead emails generated for the currently authenticated user."""
    items = email_service.list_emails_for_user(
        email=current_user.get("email"),
        uid=current_user.get("id"),
        limit=limit,
    )
    return {"emails": items, "count": len(items), "smtp_configured": settings.is_smtp_configured()}


# ==================== OFFICER-ONLY VERIFICATION REVIEW ROUTES ====================


@portal_router.get("/officer/verifications", response_model=List[OfficerVerificationView])
def officer_list_verifications(
    status_filter: Optional[str] = Query(None),
    include_drafts: bool = Query(False),
    current_user: Dict[str, Any] = Depends(require_strict_officer),
):
    """Officer-only endpoint listing submitted applicant verification applications."""
    records = verification_store.list_for_officer(
        status_filter=status_filter,
        include_drafts=include_drafts,
    )
    return [verification_store.to_officer_view(r) for r in records]


@portal_router.get("/officer/verifications/{application_id}", response_model=OfficerVerificationView)
def officer_get_verification(
    application_id: str,
    current_user: Dict[str, Any] = Depends(require_strict_officer),
):
    """Officer-only endpoint retrieving full verification dossier."""
    rec = verification_store.get_by_application_id(application_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Verification application not found.")
    return verification_store.to_officer_view(rec)


@portal_router.post("/officer/verifications/{application_id}/decision", response_model=OfficerVerificationView)
def officer_decide_verification(
    application_id: str,
    req: VerificationReviewUpdateRequest,
    current_user: Dict[str, Any] = Depends(require_strict_officer),
):
    """
    Authorized Officer review action:
    - Transitions application status (`Under Review`, `Verification In Progress`, `Verified`, `Rejected`, `Action Required`)
    - On `Verified`: issues immutable CertificateRecord + seals Audit Ledger + triggers approval & certificate emails
    - On `Rejected`: revokes token eligibility + triggers rejection email
    - On `Action Required`: records applicant instructions + triggers additional-info email
    """
    rec = verification_store.get_by_application_id(application_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Verification application not found.")
    if rec.get("status") == ApplicantVerificationStatus.DRAFT.value:
        raise HTTPException(status_code=400, detail="Cannot adjudicate an unsubmitted Draft application.")

    reviewer_id = current_user.get("id") or "OFFICER"
    reviewer_name = current_user.get("full_name") or "TrustX Officer"

    audit_block = audit_chain.record_event(
        event_type="OFFICER_VERIFICATION_DECISION",
        case_id=rec.get("case_id") or application_id,
        payload={
            "application_id": application_id,
            "tid": rec.get("tid"),
            "status": req.status.value,
            "reviewer_id": reviewer_id,
            "notes_hash": hashlib.sha256((req.internal_reviewer_notes or "").encode("utf-8")).hexdigest(),
        },
        details={
            "reviewer_name": reviewer_name,
            "applicant_feedback": req.applicant_feedback,
        },
    )

    updated = verification_store.update_officer_review(
        application_id=application_id,
        new_status=req.status,
        reviewer_id=reviewer_id,
        reviewer_name=reviewer_name,
        applicant_feedback=req.applicant_feedback,
        internal_reviewer_notes=req.internal_reviewer_notes,
        audit_block_hash=audit_block.block_hash,
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Verification application not found.")

    # Synchronize linked CaseRecord in case_store
    if updated.get("case_id"):
        mapped_action = {
            ApplicantVerificationStatus.VERIFIED: ReviewAction.APPROVED,
            ApplicantVerificationStatus.REJECTED: ReviewAction.REJECTED,
            ApplicantVerificationStatus.ACTION_REQUIRED: ReviewAction.REQUEST_ADDITIONAL_EVIDENCE,
            ApplicantVerificationStatus.VERIFICATION_IN_PROGRESS: ReviewAction.PENDING,
            ApplicantVerificationStatus.UNDER_REVIEW: ReviewAction.PENDING,
        }.get(req.status, ReviewAction.PENDING)
        case_store.update_decision(
            case_id=updated["case_id"],
            decision=mapped_action,
            reviewer_id=reviewer_id,
            reviewer_notes=req.internal_reviewer_notes or req.applicant_feedback or f"Updated to {req.status.value}",
        )

    # Dispatch event-specific official letterhead email
    recipient = updated.get("applicant_email")
    if recipient:
        if req.status == ApplicantVerificationStatus.VERIFIED:
            email_service.send_event_email(
                event_type="verification_approved",
                recipient_email=recipient,
                applicant_name=updated["applicant_name"],
                applicant_uid=updated["applicant_uid"],
                tid=updated.get("tid"),
                application_id=application_id,
                verification_status=req.status.value,
                instructions=req.applicant_feedback,
                extra_details={
                    "Verification Token": updated.get("token_id") or "",
                    "Verified Date": updated.get("verified_at") or "",
                },
            )
            email_service.send_event_email(
                event_type="certificate_issued",
                recipient_email=recipient,
                applicant_name=updated["applicant_name"],
                applicant_uid=updated["applicant_uid"],
                tid=updated.get("tid"),
                application_id=application_id,
                verification_status="Verified",
                extra_details={
                    "Certificate ID": updated.get("certificate_id") or "",
                    "Verification Token": updated.get("token_id") or "",
                    "Integrity Hash": (updated.get("certificate_hash") or "")[:32] + "...",
                },
            )
        elif req.status == ApplicantVerificationStatus.REJECTED:
            email_service.send_event_email(
                event_type="verification_rejected",
                recipient_email=recipient,
                applicant_name=updated["applicant_name"],
                applicant_uid=updated["applicant_uid"],
                tid=updated.get("tid"),
                application_id=application_id,
                verification_status=req.status.value,
                instructions=req.applicant_feedback,
            )
        elif req.status == ApplicantVerificationStatus.ACTION_REQUIRED:
            email_service.send_event_email(
                event_type="additional_info_required",
                recipient_email=recipient,
                applicant_name=updated["applicant_name"],
                applicant_uid=updated["applicant_uid"],
                tid=updated.get("tid"),
                application_id=application_id,
                verification_status=req.status.value,
                instructions=req.applicant_feedback,
            )
        else:
            email_service.send_event_email(
                event_type="document_verification_update",
                recipient_email=recipient,
                applicant_name=updated["applicant_name"],
                applicant_uid=updated["applicant_uid"],
                tid=updated.get("tid"),
                application_id=application_id,
                verification_status=req.status.value,
                instructions=req.applicant_feedback,
            )

    return verification_store.to_officer_view(updated)


@portal_router.post("/officer/verifications/{application_id}/revoke", response_model=OfficerVerificationView)
def officer_revoke_verification(
    application_id: str,
    req: VerificationRevokeRequest,
    current_user: Dict[str, Any] = Depends(require_strict_officer),
):
    """Revoke a previously issued certificate & verification token with full audit trail and email notification."""
    rec = verification_store.get_by_application_id(application_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Verification application not found.")
    if not rec.get("certificate_id") and rec.get("status") != ApplicantVerificationStatus.VERIFIED.value:
        raise HTTPException(status_code=400, detail="Only approved or certified applications can be revoked.")

    reviewer_id = current_user.get("id") or "OFFICER"
    reviewer_name = current_user.get("full_name") or "TrustX Officer"

    audit_chain.record_event(
        event_type="CERTIFICATE_REVOKED",
        case_id=rec.get("case_id") or application_id,
        payload={
            "application_id": application_id,
            "certificate_id": rec.get("certificate_id"),
            "tid": rec.get("tid"),
            "reviewer_id": reviewer_id,
            "reason_hash": hashlib.sha256(req.reason.encode("utf-8")).hexdigest(),
        },
        details={"reviewer_name": reviewer_name, "reason": req.reason},
    )

    revoked_rec = verification_store.revoke_certificate(
        application_id=application_id,
        reviewer_id=reviewer_id,
        reviewer_name=reviewer_name,
        reason=req.reason,
        internal_reviewer_notes=req.internal_reviewer_notes,
    )
    if not revoked_rec:
        raise HTTPException(status_code=404, detail="Verification application not found.")

    if revoked_rec.get("case_id"):
        case_store.update_decision(
            case_id=revoked_rec["case_id"],
            decision=ReviewAction.REJECTED,
            reviewer_id=reviewer_id,
            reviewer_notes=f"Certificate Revoked: {req.reason}",
        )

    recipient = revoked_rec.get("applicant_email")
    if recipient:
        email_service.send_event_email(
            event_type="verification_rejected",
            recipient_email=recipient,
            applicant_name=revoked_rec["applicant_name"],
            applicant_uid=revoked_rec["applicant_uid"],
            tid=revoked_rec.get("tid"),
            application_id=application_id,
            verification_status="Revoked",
            instructions=f"Your TrustX AI verification certificate has been revoked. Reason: {req.reason}",
            extra_details={
                "Revoked Certificate ID": revoked_rec.get("certificate_id") or "N/A",
                "Verification Token": revoked_rec.get("token_id") or "N/A",
            },
        )

    return verification_store.to_officer_view(revoked_rec)


@portal_router.get("/officer/verifications/{application_id}/certificate/pdf")
def officer_download_certificate_pdf(
    application_id: str,
    current_user: Dict[str, Any] = Depends(require_strict_officer),
):
    """Officer-only endpoint to inspect/download an issued, active verification certificate PDF."""
    rec = verification_store.get_by_application_id(application_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Verification application not found.")
    if rec.get("status") != ApplicantVerificationStatus.VERIFIED.value or not rec.get("certificate_id"):
        raise HTTPException(status_code=403, detail="Certificate is only available for Verified applications.")
    cert = verification_store.get_certificate_by_application(application_id)
    if not cert or cert.revoked:
        raise HTTPException(status_code=404, detail="Issued certificate record not found or revoked.")

    audit_chain.record_event(
        event_type="CERTIFICATE_PDF_DOWNLOADED",
        case_id=rec.get("case_id") or application_id,
        payload={
            "application_id": application_id,
            "certificate_id": cert.certificate_id,
            "tid": cert.tid,
            "downloaded_by": current_user["id"],
        },
        details={"role": current_user.get("role", "Officer")},
    )
    pdf_buf = certificate_pdf_service.generate_certificate_pdf(cert)
    filename = f"TrustX_Certificate_{cert.tid}_{cert.certificate_id}.pdf"
    return StreamingResponse(
        pdf_buf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@portal_router.get("/officer/emails")
def officer_list_email_outbox(
    limit: int = Query(50, ge=1, le=200),
    current_user: Dict[str, Any] = Depends(require_strict_officer),
):
    """Officer-only endpoint inspecting notification outbox statuses without changing delivery state."""
    items = email_service.list_all_outbox(limit=limit)
    return {
        "emails": items,
        "count": len(items),
        "smtp_configured": settings.is_smtp_configured(),
    }


@portal_router.post("/officer/emails/retry")
def officer_retry_pending_emails(
    email_id: Optional[str] = Query(None),
    current_user: Dict[str, Any] = Depends(require_strict_officer),
):
    """Authorized officer/admin retry endpoint for delivery_pending or failed outbox emails."""
    return email_service.retry_pending_deliveries(email_id=email_id)


# ==================== PUBLIC TOKEN & QR CERTIFICATE VERIFICATION ====================


def _validate_and_rate_limit_public_verify(request: Request, identifier: str) -> str:
    client_ip = request.client.host if request.client else "unknown"
    is_limited, retry_after = _public_verify_limiter.is_rate_limited(f"public_verify:{client_ip}")
    if is_limited:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Verification rate limit exceeded. Try again in {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )

    clean = (identifier or "").strip()
    if not re.fullmatch(r"[A-Za-z0-9_-]{3,128}", clean):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid verification identifier format. Expected alphanumeric TID, VTOK, or CERT ID.",
        )
    return clean


@portal_router.get("/verify/token/{token_or_tid}", response_model=PublicTokenVerificationResponse)
def public_verify_token_path(
    token_or_tid: str,
    request: Request,
    id: Optional[str] = Query(None, max_length=128),
):
    """Public verification endpoint for QR codes, TrustX IDs (TID), Token IDs, and Certificate IDs."""
    clean = _validate_and_rate_limit_public_verify(request, token_or_tid)
    return verification_store.verify_token_or_tid(clean, expected_cert_id=id)


@portal_router.get("/verify/status", response_model=PublicTokenVerificationResponse)
def public_verify_token_query(
    request: Request,
    token: str = Query(..., min_length=3, max_length=128),
    id: Optional[str] = Query(None, max_length=128),
):
    """Query-parameter variant of the public verification endpoint."""
    clean = _validate_and_rate_limit_public_verify(request, token)
    return verification_store.verify_token_or_tid(clean, expected_cert_id=id)


def render_share_verify_response(
    request: Request,
    token: str,
    cert_id: Optional[str] = None,
) -> HTMLResponse:
    """
    Build a privacy-safe server-rendered OpenGraph HTML preview page for
    WhatsApp/Telegram/Facebook crawlers and redirect human visitors to the SPA.
    Never includes PII (no names, DOB, document numbers, or photos).
    """
    client_ip = request.client.host if request.client else "unknown"
    is_limited, retry_after = _public_verify_limiter.is_rate_limited(f"public_verify:{client_ip}")
    if is_limited:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Verification rate limit exceeded. Try again in {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )

    public_app_url = settings.get_public_app_url()
    clean_tok = (token or "").strip()
    token_valid_fmt = bool(re.fullmatch(r"[A-Za-z0-9_-]{3,128}", clean_tok))
    clean_cert = (cert_id or "").strip() or None
    if clean_cert and not re.fullmatch(r"[A-Za-z0-9_-]{3,128}", clean_cert):
        clean_cert = None

    if not token_valid_fmt:
        result = None
    else:
        result = verification_store.verify_token_or_tid(clean_tok, expected_cert_id=clean_cert)

    if not result or result.status in ("Not Found", "Invalid"):
        status_code = status.HTTP_404_NOT_FOUND
        image_slug = "not-found.png"
        og_title = "TrustX Credential Lookup — Not found"
        og_desc = "Credential verification record was not found or is invalid."
        cache_control = "no-store"
        redirect_target = f"{public_app_url}/verify"
    else:
        status_code = status.HTTP_200_OK
        if result.valid and result.status == "Verified":
            status_label = "Verified"
            image_slug = "verified.png"
        elif result.status in ("Revoked", "Expired"):
            status_label = "Revoked"
            image_slug = "revoked.png"
        else:
            status_label = "Under review"
            image_slug = "under-review.png"
        cred_type = (result.credential_type or "Identity Credential").strip()
        og_title = f"TrustX Verified Credential — {status_label}"
        og_desc = f"Credential type: {cred_type} | Status: {status_label}. Verify authenticity on TrustX AI."
        cache_control = "public, max-age=300"
        redirect_target = f"{public_app_url}/verify/{quote(clean_tok, safe='')}"

    escaped_title = html.escape(og_title, quote=True)
    escaped_desc = html.escape(og_desc, quote=True)
    escaped_image = html.escape(f"{public_app_url}/og/{image_slug}", quote=True)
    escaped_og_url = html.escape(
        f"{public_app_url}/share/verify/{quote(clean_tok, safe='')}" if token_valid_fmt else f"{public_app_url}/verify",
        quote=True,
    )
    escaped_redirect = html.escape(redirect_target, quote=True)
    js_redirect = json.dumps(redirect_target)

    body = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="robots" content="noindex, nofollow" />
  <title>{escaped_title}</title>
  <meta name="description" content="{escaped_desc}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="TrustX AI" />
  <meta property="og:title" content="{escaped_title}" />
  <meta property="og:description" content="{escaped_desc}" />
  <meta property="og:url" content="{escaped_og_url}" />
  <meta property="og:image" content="{escaped_image}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="{escaped_title}" />
  <meta property="og:locale" content="en_US" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="{escaped_title}" />
  <meta name="twitter:description" content="{escaped_desc}" />
  <meta name="twitter:image" content="{escaped_image}" />
  <meta http-equiv="refresh" content="0;url={escaped_redirect}" />
</head>
<body>
  <p>{escaped_title}: {escaped_desc}</p>
  <p><a href="{escaped_redirect}">Open TrustX Verification Status</a></p>
  <script>window.location.replace({js_redirect});</script>
</body>
</html>"""

    return HTMLResponse(
        content=body,
        status_code=status_code,
        headers={
            "X-Robots-Tag": "noindex, nofollow",
            "Cache-Control": cache_control,
        },
    )


@share_router.get("/share/verify/{token}", response_class=HTMLResponse)
def share_verify_preview(
    token: str,
    request: Request,
    id: Optional[str] = Query(None, max_length=128),
):
    """Server-rendered OpenGraph preview endpoint for shared verification links."""
    return render_share_verify_response(request=request, token=token, cert_id=id)
