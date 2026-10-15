"""
TrustX AI - REST API Endpoints
Provides assessment, case review, audit ledger, and synthetic benchmarking routes.
"""

import io
import os
import time
import uuid
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Query, Request
from PIL import Image

from app.core.config import settings
from app.core.security import calculate_sha256
from app.core.case_store import case_store
from app.models.schemas import (
    DigitalTrustAssessment,
    DocumentForensicsResult,
    BiometricResult,
    ContextualRiskResult,
    CaseRecord,
    ReviewAction,
    ReviewDecisionRequest,
    AuditBlock,
    SyntheticPersona,
    RiskTier
)
from app.engines.doc_forensics import doc_forensics_engine
from app.engines.biometric_engine import biometric_engine
from app.engines.context_engine import context_engine
from app.engines.fusion_engine import trust_fusion_engine
from app.engines.audit_chain import audit_chain
from app.synthetic.dataset_generator import dataset_generator

router = APIRouter(prefix="/api", tags=["TrustX AI"])

@router.get("/health")
def get_health():
    """Health check endpoint."""
    blocks = audit_chain.load_chain()
    cases = case_store.list_cases()
    return {
        "status": "healthy",
        "app_name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.APP_ENV,
        "audit_blocks_count": len(blocks),
        "total_cases_count": len(cases),
        "timestamp": time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
    }

@router.get("/config")
def get_config():
    """Return system weighting factors and decision thresholds."""
    return {
        "weights": {
            "document_forensics": settings.WEIGHT_DOCUMENT_FORENSICS,
            "biometric_liveness": settings.WEIGHT_BIOMETRIC_LIVENESS,
            "metadata_integrity": settings.WEIGHT_METADATA_INTEGRITY,
            "contextual_behavior": settings.WEIGHT_CONTEXTUAL_BEHAVIOR
        },
        "thresholds": {
            "low_risk_fast_track": settings.THRESHOLD_LOW_RISK_FAST_TRACK,
            "moderate_risk_review": settings.THRESHOLD_MODERATE_RISK_REVIEW,
            "high_risk_flag": settings.THRESHOLD_HIGH_RISK_FLAG,
            "mandatory_review": settings.MANDATORY_REVIEW_THRESHOLD
        },
        "hitl_policy": {
            "allow_automated_rejection": settings.ALLOW_AUTOMATED_REJECTION,
            "allow_automated_acceptance": settings.ALLOW_AUTOMATED_ACCEPTANCE,
            "max_permissible_score": settings.MAX_PERMISSIBLE_TRUST_SCORE,
            "min_permissible_score": settings.MIN_PERMISSIBLE_TRUST_SCORE
        }
    }

@router.post("/assess", response_model=CaseRecord)
async def assess_identity(
    request: Request,
    document: UploadFile = File(..., description="Document image file"),
    selfie: UploadFile = File(..., description="Selfie / portrait image file"),
    applicant_name: str = Form("Jane Doe"),
    credential_type: str = Form("National ID"),
    document_number: str = Form("DOC-772910"),
    ip_address: Optional[str] = Form(None),
    user_agent: Optional[str] = Form(None),
    keystroke_jitter_ms: Optional[float] = Form(58.0),
    is_pasted: Optional[bool] = Form(False),
    form_time_seconds: Optional[float] = Form(24.0)
):
    """
    Run the end-to-end multi-modal trust assessment on uploaded credential and selfie.
    """
    case_id = f"CASE-{uuid.uuid4().hex[:8].upper()}"
    now_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())

    # Read bytes
    try:
        doc_bytes = await document.read()
        selfie_bytes = await selfie.read()
        doc_img = Image.open(io.BytesIO(doc_bytes)).convert("RGB")
        selfie_img = Image.open(io.BytesIO(selfie_bytes)).convert("RGB")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid image format: {str(e)}")

    # Save images to upload dir
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    doc_filename = f"{case_id}_document.jpg"
    selfie_filename = f"{case_id}_selfie.jpg"
    doc_path = settings.UPLOAD_DIR / doc_filename
    selfie_path = settings.UPLOAD_DIR / selfie_filename

    doc_img.save(doc_path, "JPEG", quality=95)
    selfie_img.save(selfie_path, "JPEG", quality=95)

    doc_url = f"/data/uploads/{doc_filename}"
    selfie_url = f"/data/uploads/{selfie_filename}"

    # Fallback client telemetry
    client_ip = ip_address or (request.client.host if request.client else "127.0.0.1")
    client_ua = user_agent or request.headers.get("user-agent", "Mozilla/5.0")

    # 1. Document Forensics
    doc_data = doc_forensics_engine.analyze_document(doc_img)
    doc_result = DocumentForensicsResult(**doc_data)

    # 2. Biometric Verification & Passive Liveness
    bio_data = biometric_engine.evaluate_biometrics(doc_img, selfie_img)
    bio_result = BiometricResult(**bio_data)

    # 3. Contextual & Behavioral Dynamics
    ctx_data = context_engine.evaluate_context(
        ip_address=client_ip,
        user_agent=client_ua,
        keystroke_jitter_ms=keystroke_jitter_ms or 50.0,
        is_pasted=bool(is_pasted),
        form_time_seconds=form_time_seconds or 20.0,
        document_number=document_number,
        applicant_name=applicant_name
    )
    ctx_result = ContextualRiskResult(**ctx_data)

    # 4. Cryptographic Audit Ledger Entry
    doc_hash = calculate_sha256(doc_bytes)
    selfie_hash = calculate_sha256(selfie_bytes)
    audit_block = audit_chain.record_event(
        event_type="ASSESSMENT_PRODUCED",
        case_id=case_id,
        payload={
            "case_id": case_id,
            "applicant_name": applicant_name,
            "doc_hash": doc_hash,
            "selfie_hash": selfie_hash,
            "tamper_risk_score": doc_result.tamper_risk_score,
            "liveness_risk_score": bio_result.liveness_risk_score,
            "context_risk_score": ctx_result.context_risk_score
        },
        details={
            "credential_type": credential_type,
            "document_number": document_number,
            "liveness_verdict": bio_result.passive_liveness_verdict
        }
    )

    # 5. Multi-Modal Fusion & Explainable AI
    assessment = trust_fusion_engine.fuse_assessments(
        case_id=case_id,
        timestamp=now_iso,
        doc_result=doc_result,
        bio_result=bio_result,
        ctx_result=ctx_result,
        audit_hash=audit_block.block_hash
    )

    case = CaseRecord(
        case_id=case_id,
        created_at=now_iso,
        applicant_name=applicant_name,
        credential_type=credential_type,
        status=ReviewAction.PENDING,
        assessment=assessment,
        document_image_url=doc_url,
        selfie_image_url=selfie_url
    )

    case_store.save_case(case)
    return case

@router.get("/cases", response_model=List[CaseRecord])
def get_cases(
    status: Optional[str] = Query(None, description="Filter by review status"),
    risk_tier: Optional[str] = Query(None, description="Filter by risk tier")
):
    """Retrieve all verification cases."""
    return case_store.list_cases(status=status, risk_tier=risk_tier)

@router.get("/cases/{case_id}", response_model=CaseRecord)
def get_case(case_id: str):
    """Retrieve details of a single verification case."""
    case = case_store.get_case(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    return case

@router.post("/cases/{case_id}/decision", response_model=CaseRecord)
def submit_case_decision(case_id: str, request: ReviewDecisionRequest):
    """
    Submit a human officer review decision for a case.
    Appends an immutable block to the audit ledger.
    """
    case = case_store.get_case(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    # Record decision in cryptographic audit chain
    audit_chain.record_event(
        event_type="OFFICER_REVIEW_DECISION",
        case_id=case_id,
        payload={
            "decision": request.decision.value,
            "reviewer_id": request.reviewer_id,
            "notes_hash": calculate_sha256(request.reviewer_notes)
        },
        details={
            "reviewer_id": request.reviewer_id,
            "override_reason": request.override_reason,
            "notes": request.reviewer_notes
        }
    )

    updated_case = case_store.update_decision(
        case_id=case_id,
        decision=request.decision,
        reviewer_id=request.reviewer_id,
        reviewer_notes=request.reviewer_notes,
        override_reason=request.override_reason
    )
    return updated_case

@router.get("/audit/chain", response_model=List[AuditBlock])
def get_audit_chain():
    """Retrieve the full tamper-evident audit ledger."""
    return audit_chain.load_chain()

@router.post("/audit/verify")
def verify_audit_ledger():
    """
    Cryptographically verify all block header hashes and linkage in the audit ledger.
    """
    return audit_chain.verify_ledger_integrity()

@router.get("/synthetic/personas", response_model=List[SyntheticPersona])
def list_synthetic_personas():
    """List available academic synthetic personas and scenarios."""
    return dataset_generator.generate_preset_scenarios()

@router.post("/synthetic/run-scenario/{persona_id}", response_model=CaseRecord)
def run_synthetic_scenario(persona_id: str):
    """
    Execute full forensic assessment pipeline on a specific synthetic scenario.
    """
    personas = dataset_generator.generate_preset_scenarios()
    target = next((p for p in personas if p.persona_id == persona_id), None)
    if not target:
        raise HTTPException(status_code=404, detail=f"Persona '{persona_id}' not found")

    doc_file_path = os.path.join(settings.SYNTHETIC_DIR, target.doc_image_file)
    selfie_file_path = os.path.join(settings.SYNTHETIC_DIR, target.selfie_image_file)

    if not os.path.exists(doc_file_path) or not os.path.exists(selfie_file_path):
        raise HTTPException(status_code=500, detail="Synthetic image files not found on disk")

    doc_img = Image.open(doc_file_path).convert("RGB")
    selfie_img = Image.open(selfie_file_path).convert("RGB")

    case_id = f"SYNTH-{target.name.split()[0].upper()}-{uuid.uuid4().hex[:4].upper()}"
    now_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())

    # 1. Document Forensics
    doc_data = doc_forensics_engine.analyze_document(doc_img)
    doc_result = DocumentForensicsResult(**doc_data)

    # 2. Biometrics
    bio_data = biometric_engine.evaluate_biometrics(doc_img, selfie_img)
    bio_result = BiometricResult(**bio_data)

    scenario_docs = {
        "persona-1-authentic": "LUM-9281740-A",
        "persona-2-tampered-doc": "LUM-5519203-B",
        "persona-3-screen-replay": "LUM-7734190-C",
        "persona-4-synthetic-fraud": "LUM-9281740-A"
    }
    doc_number = scenario_docs.get(target.persona_id, f"SYN-{uuid.uuid4().hex[:6].upper()}")
    ctx_data = context_engine.evaluate_context(
        ip_address=target.ip_address,
        user_agent=target.user_agent,
        keystroke_jitter_ms=target.simulated_keystroke_jitter,
        is_pasted=target.is_pasted,
        form_time_seconds=2.5 if target.is_pasted else 25.0,
        document_number=doc_number,
        applicant_name=target.name
    )
    ctx_result = ContextualRiskResult(**ctx_data)

    # 4. Audit Block
    audit_block = audit_chain.record_event(
        event_type="SYNTHETIC_BENCHMARK_EVALUATION",
        case_id=case_id,
        payload={
            "persona_id": target.persona_id,
            "scenario_title": target.scenario_title,
            "tamper_risk_score": doc_result.tamper_risk_score,
            "liveness_risk_score": bio_result.liveness_risk_score,
            "context_risk_score": ctx_result.context_risk_score
        },
        details={
            "scenario": target.scenario_title,
            "intended_tier": target.intended_risk_tier.value
        }
    )

    # 5. Fusion
    assessment = trust_fusion_engine.fuse_assessments(
        case_id=case_id,
        timestamp=now_iso,
        doc_result=doc_result,
        bio_result=bio_result,
        ctx_result=ctx_result,
        audit_hash=audit_block.block_hash
    )

    case = CaseRecord(
        case_id=case_id,
        created_at=now_iso,
        applicant_name=target.name,
        credential_type=target.doc_type,
        status=ReviewAction.PENDING,
        assessment=assessment,
        document_image_url=f"/data/synthetic_samples/{target.doc_image_file}",
        selfie_image_url=f"/data/synthetic_samples/{target.selfie_image_file}"
    )

    case_store.save_case(case)
    return case

@router.post("/synthetic/generate-all")
def generate_and_evaluate_all_scenarios():
    """
    Run all 4 academic benchmark scenarios to populate the case registry with
    comprehensive test specimens covering all risk tiers.
    """
    personas = dataset_generator.generate_preset_scenarios()
    created_cases = []
    for p in personas:
        case = run_synthetic_scenario(p.persona_id)
        created_cases.append(case)
    return {
        "message": f"Successfully evaluated and populated {len(created_cases)} synthetic benchmark cases.",
        "case_ids": [c.case_id for c in created_cases]
    }
