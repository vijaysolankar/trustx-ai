"""Synthetic benchmark personas and DigiLocker sandbox routes."""

import os
import time
import uuid
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException, status
from PIL import Image

from app.core.auth import require_authenticated_officer
from app.core.case_store import case_store
from app.core.config import settings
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
    DigiLockerSimulateRequest,
    DigiLockerSimulateResponse,
    DocumentForensicsResult,
    ReviewAction,
    SyntheticPersona,
)
from app.synthetic.dataset_generator import dataset_generator

router = APIRouter(tags=["Synthetic & DigiLocker"])


def _require_demo_mode_enabled() -> None:
    if settings.APP_ENV != "academic_demo":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Synthetic benchmarks and simulation sandboxes are disabled outside academic_demo mode.",
        )


@router.get("/synthetic/personas", response_model=List[SyntheticPersona])
def list_synthetic_personas(
    current_user: Dict[str, Any] = Depends(require_authenticated_officer),
):
    """List available synthetic personas and scenarios (demo mode & officer role required)."""
    _require_demo_mode_enabled()
    return dataset_generator.generate_preset_scenarios()


@router.post("/synthetic/run-scenario/{persona_id}", response_model=CaseRecord)
def run_synthetic_scenario(
    persona_id: str,
    current_user: Dict[str, Any] = Depends(require_authenticated_officer),
):
    """Execute full forensic assessment pipeline on a specific synthetic scenario."""
    _require_demo_mode_enabled()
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

    doc_data = doc_forensics_engine.analyze_document(doc_img)
    doc_result = DocumentForensicsResult(**doc_data)

    bio_data = biometric_engine.evaluate_biometrics(doc_img, selfie_img)
    bio_result = BiometricResult(**bio_data)

    scenario_docs = {
        "persona-1-authentic": "LUM-9281740-A",
        "persona-2-tampered-doc": "LUM-5519203-B",
        "persona-3-screen-replay": "LUM-7734190-C",
        "persona-4-synthetic-fraud": "LUM-9281740-A",
    }
    doc_number = scenario_docs.get(target.persona_id, f"SYN-{uuid.uuid4().hex[:6].upper()}")
    ctx_data = context_engine.evaluate_context(
        ip_address=target.ip_address,
        user_agent=target.user_agent,
        keystroke_jitter_ms=target.simulated_keystroke_jitter,
        is_pasted=target.is_pasted,
        form_time_seconds=2.5 if target.is_pasted else 25.0,
        document_number=doc_number,
        applicant_name=target.name,
    )
    ctx_result = ContextualRiskResult(**ctx_data)

    scenario_dobs = {
        "persona-1-authentic": "1994-08-14",
        "persona-2-tampered-doc": "1988-11-20",
        "persona-3-screen-replay": "1997-03-22",
        "persona-4-synthetic-fraud": "1991-06-30",
    }
    dob = scenario_dobs.get(target.persona_id, "1990-01-01")
    id_verif = identity_verification_engine.verify_identity(
        claimed_name=target.name,
        credential_type=target.doc_type,
        claimed_document_number=doc_number,
        doc_image=doc_img,
        selfie_image=selfie_img,
        claimed_dob=dob,
        consent_given=True,
    )

    audit_block = audit_chain.record_event(
        event_type="SYNTHETIC_BENCHMARK_EVALUATION",
        case_id=case_id,
        payload={
            "persona_id": target.persona_id,
            "scenario_title": target.scenario_title,
            "tamper_risk_score": doc_result.tamper_risk_score,
            "liveness_risk_score": bio_result.liveness_risk_score,
            "context_risk_score": ctx_result.context_risk_score,
            "field_match_rate": id_verif.overall_field_match_rate,
        },
        details={
            "scenario": target.scenario_title,
            "intended_tier": target.intended_risk_tier.value,
        },
    )

    assessment = trust_fusion_engine.fuse_assessments(
        case_id=case_id,
        timestamp=now_iso,
        doc_result=doc_result,
        bio_result=bio_result,
        ctx_result=ctx_result,
        audit_hash=audit_block.block_hash,
        identity_result=id_verif,
    )
    assessment.identity_verification = id_verif

    case = CaseRecord(
        case_id=case_id,
        dt_id=id_verif.dt_id,
        created_at=now_iso,
        applicant_name=target.name,
        credential_type=target.doc_type,
        status=ReviewAction.PENDING,
        assessment=assessment,
        identity_verification=id_verif,
        document_image_url=f"/data/synthetic_samples/{target.doc_image_file}",
        selfie_image_url=f"/data/synthetic_samples/{target.selfie_image_file}",
    )

    case_store.save_case(case)
    return case


@router.post("/synthetic/generate-all")
def generate_and_evaluate_all_scenarios(
    current_user: Dict[str, Any] = Depends(require_authenticated_officer),
):
    """Run all synthetic benchmark scenarios to populate test cases."""
    _require_demo_mode_enabled()
    personas = dataset_generator.generate_preset_scenarios()
    created_cases = []
    for p in personas:
        case = run_synthetic_scenario(p.persona_id, current_user=current_user)
        created_cases.append(case)
    return {
        "message": f"Successfully evaluated and populated {len(created_cases)} synthetic benchmark cases.",
        "case_ids": [c.case_id for c in created_cases],
    }


@router.get("/digilocker/status")
def get_digilocker_status():
    """Check DigiLocker / Aadhaar verification gateway availability."""
    is_configured = settings.is_digilocker_configured()
    return {
        "status": "Online" if is_configured else "Not configured",
        "available": is_configured,
        "configured": is_configured,
        "environment": settings.APP_ENV,
        "authority": "Unique Identification Authority of India (UIDAI) / MeitY",
        "message": (
            "Institutional sovereign gateway connected."
            if is_configured
            else "DigiLocker integration is not configured. Government institutional API credentials (MeitY/UIDAI) are required for live attestation."
        ),
    }


@router.post("/digilocker/simulate", response_model=DigiLockerSimulateResponse)
def simulate_digilocker_verification(
    req: DigiLockerSimulateRequest,
    current_user: Dict[str, Any] = Depends(require_authenticated_officer),
):
    """Sandbox DigiLocker verification simulator (demo mode & officer role required)."""
    _require_demo_mode_enabled()
    if not req.consent_given:
        raise HTTPException(
            status_code=400,
            detail="Explicit statutory applicant consent is mandatory prior to querying federated identity attestation.",
        )

    timestamp = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
    disclaimer = (
        "Development & Educational Simulation Sandbox: This verification was produced in an isolated sandbox environment. "
        "Official sovereign verification requires production institutional credentials approved by MeitY / UIDAI."
    )

    authority = (
        "Unique Identification Authority of India (UIDAI)"
        if "Aadhaar" in req.credential_type
        else "Income Tax Department / Central Board of Direct Taxes"
        if "PAN" in req.credential_type
        else "Ministry of Road Transport and Highways (MoRTH)"
        if "Driving" in req.credential_type
        else "National Academic Depository (NAD) / DigiLocker Issuer Root"
    )

    if req.simulate_outcome == "success":
        ver_status = "GENUINE_ATTESTED"
        sig_valid = True
        returned_fields = {
            "issued_to": req.applicant_name,
            "document_id": req.document_number,
            "issuing_authority": authority,
            "attestation_assurance_level": "e-KYC Level 3 Cryptographic Signature",
            "document_status": "ACTIVE_VALID",
            "certificate_serial": f"DL-CERT-{uuid.uuid4().hex[:10].upper()}",
            "signed_at": timestamp,
        }
    elif req.simulate_outcome == "mismatch":
        ver_status = "FLAGGED_NAME_MISMATCH"
        sig_valid = False
        returned_fields = {
            "submitted_name": req.applicant_name,
            "record_name": "ANONYMOUS ENTITY",
            "document_id": req.document_number,
            "mismatch_field": "APPLICANT_NAME_VARIANCE_EXCEEDED",
            "risk_verdict": "Possible identity impersonation attempt",
        }
    else:
        ver_status = "INVALID_CREDENTIAL_NOT_FOUND"
        sig_valid = False
        returned_fields = {
            "document_id": req.document_number,
            "error_code": "RECORD_NOT_FOUND_IN_SOVEREIGN_REGISTRY",
            "detail": "No matching document record exists for the provided identifier.",
        }

    audit_block = audit_chain.record_event(
        event_type="DIGILOCKER_FEDERATED_ATTESTATION",
        case_id=f"DL-{uuid.uuid4().hex[:6].upper()}",
        payload={
            "applicant_name": req.applicant_name,
            "credential_type": req.credential_type,
            "document_number": req.document_number,
            "verification_status": ver_status,
            "signature_valid": sig_valid,
        },
        details={
            "authority": authority,
            "is_sandbox_simulation": True,
            "disclaimer": disclaimer,
            "returned_fields": returned_fields,
        },
    )

    return DigiLockerSimulateResponse(
        is_demo_mode=True,
        disclaimer=disclaimer,
        verification_status=ver_status,
        credential_type=req.credential_type,
        document_number=req.document_number,
        authority=authority,
        signature_valid=sig_valid,
        returned_fields=returned_fields,
        audit_block_hash=audit_block.block_hash,
        timestamp=timestamp,
    )
