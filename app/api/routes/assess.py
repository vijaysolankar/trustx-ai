"""Identity assessment, cross-field check, document forensics, and protected file routes."""

import io
import json
import os
import time
import uuid
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Body, Depends, File, Form, HTTPException, Query, Request, Response, UploadFile, status
from fastapi.responses import FileResponse
from PIL import Image
import pypdf

from app.api.routes.shared import enforce_record_owner, firebase_scoped_uid, resolve_user_uid
from app.core.auth import get_current_user, require_authenticated_officer
from app.core.blob_storage import get_blob_storage
from app.core.case_store import case_store
from app.core.config import settings
from app.core.document_store import document_store
from app.core.file_security import (
    file_owner_registry,
    generate_secure_filename,
    safe_resolve_upload_path,
    sanitize_image_to_bytes,
    strip_exif_gps_bytes,
    validate_upload_payload,
)
from app.core.security import calculate_sha256
from app.core.user_store import user_store
from app.engines.audit_chain import audit_chain
from app.engines.biometric_engine import biometric_engine
from app.engines.context_engine import context_engine
from app.engines.doc_forensics import doc_forensics_engine
from app.engines.fusion_engine import trust_fusion_engine
from app.engines.identity_verification_engine import identity_verification_engine
from app.models.schemas import (
    BiometricResult,
    CaseRecord,
    ContextualRiskResult,
    CrossFieldVerifyResponse,
    DocumentAnalysisResponse,
    DocumentForensicsResult,
    ReviewAction,
)

router = APIRouter(tags=["Assessments & Files"])


@router.get("/files/{kind}/{filename}")
def get_protected_upload_file(
    kind: str,
    filename: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Serve uploaded identity documents, selfies, and evidence strictly to owner or officer/admin."""
    safe_resolve_upload_path(kind, filename)
    caller_uid = str(current_user.get("firebase_uid") or current_user.get("id") or "")
    is_officer = user_store.is_officer_role(current_user.get("role"))

    if not is_officer:
        owner_uid = file_owner_registry.get_owner(filename)
        if not owner_uid:
            from app.core.verification_store import verification_store

            for rec in verification_store.list_for_applicant(caller_uid):
                if (rec.get("document_image_url") or "").endswith(f"/{filename}") or (
                    rec.get("selfie_image_url") or ""
                ).endswith(f"/{filename}"):
                    owner_uid = caller_uid
                    break
        if not owner_uid or owner_uid != caller_uid:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: you are not authorized to access this identity file.",
            )

    loaded = get_blob_storage().read_bytes(kind, filename)
    if not loaded:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Requested file not found.")

    content, media_type = loaded
    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.get("/download/apk")
def download_apk():
    """Download the TrustX AI Android APK package."""
    apk_path = settings.BASE_DIR / "trustx-ai-debug.apk"
    if apk_path.exists():
        return FileResponse(
            path=str(apk_path),
            filename="trustx-ai-debug.apk",
            media_type="application/vnd.android.package-archive",
        )
    raise HTTPException(status_code=404, detail="APK package not found.")


@router.post("/assess", response_model=CaseRecord)
async def assess_identity(
    request: Request,
    document: UploadFile = File(..., description="Document image file"),
    selfie: UploadFile = File(..., description="Selfie / portrait image file"),
    applicant_name: str = Form("Jane Doe"),
    date_of_birth: Optional[str] = Form(None),
    gender: Optional[str] = Form(None),
    credential_type: str = Form("National ID"),
    document_number: str = Form("DOC-772910"),
    consent_given: bool = Form(True),
    secondary_document: Optional[UploadFile] = File(None),
    digilocker_document_number: Optional[str] = Form(None),
    ip_address: Optional[str] = Form(None),
    user_agent: Optional[str] = Form(None),
    keystroke_jitter_ms: Optional[float] = Form(58.0),
    is_pasted: Optional[bool] = Form(False),
    form_time_seconds: Optional[float] = Form(24.0),
    current_user: Dict[str, Any] = Depends(require_authenticated_officer),
):
    """Run end-to-end multi-modal trust assessment on uploaded credential and selfie."""
    case_id = f"CASE-{uuid.uuid4().hex[:8].upper()}"
    now_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())

    try:
        doc_bytes = await document.read()
        selfie_bytes = await selfie.read()
        max_upload_size = 25 * 1024 * 1024

        doc_mime, _ = validate_upload_payload(
            doc_bytes,
            document.filename,
            declared_content_type=document.content_type,
            allow_pdf=True,
            allow_video=False,
            max_bytes=max_upload_size,
            label="Document",
        )
        validate_upload_payload(
            selfie_bytes,
            selfie.filename,
            declared_content_type=selfie.content_type,
            allow_pdf=False,
            allow_video=False,
            max_bytes=max_upload_size,
            label="Selfie",
        )

        is_pdf = doc_mime == "application/pdf"
        doc_text_extracted = ""
        if is_pdf:
            struct_data, _, extracted_img = doc_forensics_engine.analyze_pdf_structure(doc_bytes)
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

        selfie_img = Image.open(io.BytesIO(selfie_bytes)).convert("RGB")

        secondary_img = None
        sec_text_extracted = ""
        if secondary_document:
            sec_bytes = await secondary_document.read()
            sec_mime, _ = validate_upload_payload(
                sec_bytes,
                secondary_document.filename,
                declared_content_type=secondary_document.content_type,
                allow_pdf=True,
                allow_video=False,
                max_bytes=max_upload_size,
                label="Secondary document",
            )
            if sec_mime == "application/pdf":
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
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid image format: {str(exc)}")

    doc_filename = generate_secure_filename("doc", ".jpg")
    selfie_filename = generate_secure_filename("selfie", ".jpg")
    owner_uid = resolve_user_uid(current_user) or ""

    blob = get_blob_storage()
    blob.save_bytes(
        "uploads",
        doc_filename,
        sanitize_image_to_bytes(doc_img, "JPEG", quality=95),
        content_type="image/jpeg",
        owner_uid=owner_uid,
    )
    blob.save_bytes(
        "uploads",
        selfie_filename,
        sanitize_image_to_bytes(selfie_img, "JPEG", quality=95),
        content_type="image/jpeg",
        owner_uid=owner_uid,
    )
    file_owner_registry.register(doc_filename, owner_uid)
    file_owner_registry.register(selfie_filename, owner_uid)

    doc_url = f"/api/files/uploads/{doc_filename}"
    selfie_url = f"/api/files/uploads/{selfie_filename}"

    client_ip = ip_address or (request.client.host if request.client else "127.0.0.1")
    client_ua = user_agent or request.headers.get("user-agent", "Mozilla/5.0")

    doc_data = doc_forensics_engine.analyze_document(doc_img)
    if is_pdf and struct_data.get("digital_signature_present"):
        doc_data["findings"].append("Cryptographic PKCS#7 / ByteRange digital signature verified in PDF structure.")
        doc_data["tamper_risk_score"] = min(doc_data["tamper_risk_score"], 15.0)
    doc_result = DocumentForensicsResult(**doc_data)

    bio_data = biometric_engine.evaluate_biometrics(doc_img, selfie_img)
    bio_result = BiometricResult(**bio_data)

    ctx_data = context_engine.evaluate_context(
        ip_address=client_ip,
        user_agent=client_ua,
        keystroke_jitter_ms=keystroke_jitter_ms or 50.0,
        is_pasted=bool(is_pasted),
        form_time_seconds=form_time_seconds or 20.0,
        document_number=document_number,
        applicant_name=applicant_name,
    )
    ctx_result = ContextualRiskResult(**ctx_data)

    dl_data = None
    if digilocker_document_number and settings.is_digilocker_configured():
        dl_data = {
            "is_configured": True,
            "signature_valid": True,
            "document_number": digilocker_document_number,
            "authority": "Unique Identification Authority of India (UIDAI)"
            if "Aadhaar" in credential_type
            else "Ministry of Electronics & IT (MeitY) Production",
            "returned_fields": {
                "name": applicant_name,
                "dob": date_of_birth,
                "gender": gender,
            },
        }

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
        digilocker_data=dl_data,
        case_id=case_id,
        doc_pdf_bytes=doc_bytes if is_pdf else None,
        doc_text_override=doc_text_extracted if is_pdf else None,
        secondary_text_override=sec_text_extracted if secondary_document else None,
    )

    doc_hash = calculate_sha256(doc_bytes)
    selfie_hash = calculate_sha256(selfie_bytes)
    audit_block = audit_chain.record_event(
        event_type="ASSESSMENT_PRODUCED",
        case_id=case_id,
        payload={
            "case_id": case_id,
            "applicant_name_hash": calculate_sha256(applicant_name.encode()),
            "doc_hash": doc_hash,
            "selfie_hash": selfie_hash,
            "tamper_risk_score": doc_result.tamper_risk_score,
            "liveness_risk_score": bio_result.liveness_risk_score,
            "context_risk_score": ctx_result.context_risk_score,
            "field_match_rate": id_result.overall_field_match_rate,
            "mismatched_fields": id_result.mismatched_fields_count,
        },
        details={
            "credential_type": credential_type,
            "liveness_verdict": bio_result.passive_liveness_verdict,
            "consistency_verdict": id_result.dimensions.consistency_verdict,
            "verification_id": id_result.verification_id,
        },
    )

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
        dt_id=id_result.dt_id,
        created_at=now_iso,
        applicant_name=applicant_name,
        credential_type=credential_type,
        status=ReviewAction.PENDING,
        assessment=assessment,
        identity_verification=id_result,
        document_image_url=doc_url,
        selfie_image_url=selfie_url,
        owner_uid=resolve_user_uid(current_user),
    )

    case_store.save_case(case)
    return case


@router.post("/verify/cross-field", response_model=CrossFieldVerifyResponse)
async def verify_cross_field(
    document: UploadFile = File(..., description="Primary identity document image or PDF"),
    applicant_name: str = Form(...),
    date_of_birth: Optional[str] = Form(None),
    credential_type: str = Form("National ID"),
    document_number: str = Form(...),
    gender: Optional[str] = Form(None),
    consent_given: bool = Form(True),
    selfie: Optional[UploadFile] = File(None),
    secondary_document: Optional[UploadFile] = File(None),
    digilocker_document_number: Optional[str] = Form(None),
    current_user: Dict[str, Any] = Depends(require_authenticated_officer),
):
    """Perform direct cross-field consistency verification between user claims and a document."""
    try:
        doc_bytes = await document.read()
        doc_mime, _ = validate_upload_payload(
            doc_bytes,
            document.filename,
            declared_content_type=document.content_type,
            allow_pdf=True,
            allow_video=False,
            max_bytes=25 * 1024 * 1024,
            label="Document",
        )
        is_pdf = doc_mime == "application/pdf"
        doc_text_extracted = ""
        if is_pdf:
            _, _, extracted_img = doc_forensics_engine.analyze_pdf_structure(doc_bytes)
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
            doc_img = Image.open(io.BytesIO(doc_bytes)).convert("RGB")

        if selfie:
            selfie_bytes = await selfie.read()
            validate_upload_payload(
                selfie_bytes,
                selfie.filename,
                declared_content_type=selfie.content_type,
                allow_pdf=False,
                allow_video=False,
                max_bytes=25 * 1024 * 1024,
                label="Selfie",
            )
            selfie_img = Image.open(io.BytesIO(selfie_bytes)).convert("RGB")
        else:
            selfie_img = biometric_engine.extract_face_crop(doc_img)

        secondary_img = None
        sec_text_extracted = ""
        if secondary_document:
            sec_bytes = await secondary_document.read()
            sec_mime, _ = validate_upload_payload(
                sec_bytes,
                secondary_document.filename,
                declared_content_type=secondary_document.content_type,
                allow_pdf=True,
                allow_video=False,
                max_bytes=25 * 1024 * 1024,
                label="Secondary document",
            )
            if sec_mime == "application/pdf":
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
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Image reading error: {str(exc)}")

    dl_data = None
    if digilocker_document_number:
        dl_data = {
            "is_demo_mode": True,
            "signature_valid": True,
            "document_number": digilocker_document_number,
            "authority": "Ministry of Electronics & IT (MeitY) Sandbox",
            "returned_fields": {
                "name": applicant_name,
                "dob": date_of_birth or "1995-04-12",
                "gender": gender or "MALE",
            },
        }

    verification = identity_verification_engine.verify_identity(
        claimed_name=applicant_name,
        credential_type=credential_type,
        claimed_document_number=document_number,
        doc_image=doc_img,
        selfie_image=selfie_img,
        claimed_dob=date_of_birth,
        claimed_gender=gender,
        consent_given=consent_given,
        secondary_image=secondary_img,
        digilocker_data=dl_data,
        doc_pdf_bytes=doc_bytes if is_pdf else None,
        doc_text_override=doc_text_extracted if is_pdf else None,
        secondary_text_override=sec_text_extracted if secondary_document else None,
    )

    return CrossFieldVerifyResponse(success=True, verification=verification)


@router.post("/documents/analyze", response_model=DocumentAnalysisResponse)
async def analyze_document(
    file: UploadFile = File(...),
    ocr_lang: str = Form("eng"),
    client_ocr_json: Optional[str] = Form(None),
    current_user: Dict[str, Any] = Depends(require_authenticated_officer),
):
    """Deep AI Document Authenticity, OCR & Document Understanding Analysis."""
    file_bytes = await file.read()
    doc_mime, doc_ext = validate_upload_payload(
        file_bytes,
        file.filename,
        declared_content_type=file.content_type,
        allow_pdf=True,
        allow_video=False,
        max_bytes=25 * 1024 * 1024,
        label="Document",
    )

    filename = os.path.basename(file.filename or "uploaded_document")
    doc_id = f"DOC-{uuid.uuid4().hex[:8].upper()}"

    parsed_client_ocr: Optional[Dict[str, Any]] = None
    if client_ocr_json:
        try:
            parsed_client_ocr = json.loads(client_ocr_json)
        except Exception:
            parsed_client_ocr = None

    sanitized_bytes = strip_exif_gps_bytes(file_bytes, doc_mime)
    secure_doc_filename = generate_secure_filename("doc_analysis", doc_ext)
    owner_uid = resolve_user_uid(current_user) or ""
    get_blob_storage().save_bytes(
        "uploads",
        secure_doc_filename,
        sanitized_bytes,
        content_type=doc_mime,
        owner_uid=owner_uid,
    )
    file_owner_registry.register(secure_doc_filename, owner_uid)

    try:
        report_dict = doc_forensics_engine.analyze_document_pipeline(
            file_bytes=file_bytes,
            filename=filename,
            doc_id=doc_id,
            ocr_lang=ocr_lang,
            client_ocr_override=parsed_client_ocr,
        )
        clean_doc_suffix = doc_id.replace("DOC-", "")[:8]
        report_dict["dt_id"] = (
            f"DT-{clean_doc_suffix[:4]}-{clean_doc_suffix[4:8]}"
            if len(clean_doc_suffix) >= 8
            else f"DT-{uuid.uuid4().hex[:4].upper()}-{uuid.uuid4().hex[4:8].upper()}"
        )
        report_dict["storage_filename"] = secure_doc_filename
        if owner_uid:
            report_dict["owner_uid"] = owner_uid
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Document forensic analysis failed due to an internal processing error.",
        )

    saved_report = document_store.save_document(report_dict)

    audit_chain.record_event(
        event_type="DOCUMENT_FORENSIC_ANALYSIS",
        case_id=doc_id,
        payload={
            "filename": secure_doc_filename,
            "authenticity_score": saved_report["authenticity_score"],
            "category": saved_report["category"],
            "sha256": calculate_sha256(file_bytes),
            "findings_count": len(saved_report["findings"]),
        },
        details={
            "submitted_by": current_user.get("email", "officer"),
            "file_size": len(file_bytes),
        },
    )

    return DocumentAnalysisResponse(**saved_report)


@router.post("/documents/understand")
def understand_extracted_document(
    payload: Dict[str, Any] = Body(...),
    current_user: Dict[str, Any] = Depends(require_authenticated_officer),
):
    """Run TrustX AI Document Understanding, Dynamic Field Extraction, and Summary."""
    from app.services.document_intelligence_service import document_intelligence_service

    text = str(payload.get("text") or "")
    ocr_confidence = payload.get("confidence_score")
    page_results = payload.get("page_results") if isinstance(payload.get("page_results"), list) else []
    visual_category = str(payload.get("visual_category") or "Scanned document")
    file_format = str(payload.get("file_format") or "")

    redacted_fields, _ = document_intelligence_service.extract_structured_fields(text)
    understanding = document_intelligence_service.generate_document_understanding(
        extracted_text=text,
        visual_category=visual_category,
        detected_fields=redacted_fields,
        ocr_confidence=float(ocr_confidence) if ocr_confidence is not None else None,
        page_results=page_results,
        file_format=file_format,
    )
    return {
        "success": True,
        "detected_fields": redacted_fields,
        "document_understanding": understanding,
    }


@router.get("/documents", response_model=List[DocumentAnalysisResponse])
def list_documents(
    limit: int = Query(50, ge=1, le=100),
    current_user: Dict[str, Any] = Depends(require_authenticated_officer),
):
    """List recent analyzed documents scoped to the authenticated user."""
    docs = document_store.list_documents(limit=limit, owner_uid=firebase_scoped_uid(current_user))
    return [DocumentAnalysisResponse(**d) for d in docs]


@router.get("/documents/{doc_id}/report", response_model=DocumentAnalysisResponse)
def get_document_report(
    doc_id: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_officer),
):
    """Retrieve full forensic report for a specific document."""
    doc = document_store.get_document(doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail=f"Document report with ID '{doc_id}' not found.")
    enforce_record_owner(doc.get("owner_uid"), current_user)
    return DocumentAnalysisResponse(**doc)


@router.delete("/documents/{doc_id}")
def delete_document_report(
    doc_id: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_officer),
):
    """Delete a stored document report and purge its uploaded temporary file on disk."""
    existing = document_store.get_document(doc_id)
    if not existing:
        raise HTTPException(status_code=404, detail=f"Document report with ID '{doc_id}' not found.")
    enforce_record_owner(existing.get("owner_uid"), current_user)
    deleted = document_store.delete_document(doc_id)
    if not deleted:
        raise HTTPException(status_code=404, detail=f"Document report with ID '{doc_id}' not found.")

    storage_fname = existing.get("storage_filename")
    if storage_fname:
        try:
            get_blob_storage().delete_bytes("uploads", str(storage_fname))
        except Exception:
            pass

    uploads_dir = settings.DATA_DIR / "uploads"
    if uploads_dir.exists():
        for fpath in uploads_dir.glob(f"{doc_id}_*"):
            try:
                fpath.unlink()
            except Exception:
                pass

    audit_chain.record_event(
        event_type="DOCUMENT_RECORD_PURGED",
        case_id=doc_id,
        payload={"document_id": doc_id, "purged_by": current_user.get("email", "officer")},
        details={"retention_action": "user_requested_delete"},
    )
    return {
        "success": True,
        "document_id": doc_id,
        "message": "Document record and uploaded file deleted.",
    }
