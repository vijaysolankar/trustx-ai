"""
TrustX AI - Integration & End-to-End API Tests
"""

import io
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from main import app
from app.models.schemas import ReviewAction, RiskTier

client = TestClient(app)

def test_health_endpoint():
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["app_name"] == "TrustX AI"
    assert data["audit_blocks_count"] >= 1

def test_config_endpoint():
    response = client.get("/api/config")
    assert response.status_code == 200
    data = response.json()
    assert "weights" in data
    assert "thresholds" in data
    assert "hitl_policy" in data

def test_audit_integrity():
    response = client.post("/api/audit/verify")
    assert response.status_code == 200
    data = response.json()
    assert data["is_valid"] is True
    assert data["broken_at_index"] is None

def test_synthetic_personas():
    response = client.get("/api/synthetic/personas")
    assert response.status_code == 200
    personas = response.json()
    assert len(personas) == 4
    ids = [p["persona_id"] for p in personas]
    assert "persona-1-authentic" in ids
    assert "persona-3-screen-replay" in ids

def test_run_synthetic_scenario_and_review():
    # 1. Run Scenario 1 (Authentic)
    response = client.post("/api/synthetic/run-scenario/persona-1-authentic")
    assert response.status_code == 200
    case = response.json()
    assert case["case_id"].startswith("SYNTH-")
    assert case["applicant_name"] == "Elena Vance"
    assert case["assessment"]["digital_trust_score"] >= 70.0
    assert case["assessment"]["risk_tier"] in [
        RiskTier.LOW_RISK_FAST_TRACK.value,
        RiskTier.MODERATE_RISK_REVIEW.value
    ]
    assert len(case["assessment"]["waterfall_breakdown"]) >= 4

    case_id = case["case_id"]

    # 2. Get case by ID
    get_res = client.get(f"/api/cases/{case_id}")
    assert get_res.status_code == 200
    assert get_res.json()["case_id"] == case_id

    # 3. Submit Review Decision
    decision_payload = {
        "decision": ReviewAction.APPROVED.value,
        "reviewer_id": "OFFICER-TEST-99",
        "reviewer_notes": "All forensic indicators confirmed clean."
    }
    dec_res = client.post(f"/api/cases/{case_id}/decision", json=decision_payload)
    assert dec_res.status_code == 200
    dec_case = dec_res.json()
    assert dec_case["status"] == ReviewAction.APPROVED.value
    assert dec_case["reviewer_id"] == "OFFICER-TEST-99"

    # 4. Verify audit ledger includes decision
    audit_res = client.get("/api/audit/chain")
    assert audit_res.status_code == 200
    chain = audit_res.json()
    assert len(chain) >= 2
    last_block = chain[-1]
    assert last_block["event_type"] == "OFFICER_REVIEW_DECISION"
    assert last_block["case_id"] == case_id

def test_assess_multipart_upload():
    # Create simple dummy images in memory
    doc = Image.new("RGB", (300, 200), color=(240, 240, 240))
    selfie = Image.new("RGB", (200, 250), color=(220, 220, 220))

    doc_buf = io.BytesIO()
    selfie_buf = io.BytesIO()
    doc.save(doc_buf, format="JPEG")
    selfie.save(selfie_buf, format="JPEG")
    doc_buf.seek(0)
    selfie_buf.seek(0)

    files = {
        "document": ("test_doc.jpg", doc_buf, "image/jpeg"),
        "selfie": ("test_selfie.jpg", selfie_buf, "image/jpeg")
    }
    data = {
        "applicant_name": "Test Candidate",
        "credential_type": "Passport",
        "document_number": "TST-990011",
        "keystroke_jitter_ms": "60.0",
        "is_pasted": "false",
        "form_time_seconds": "22.5"
    }

    res = client.post("/api/assess", files=files, data=data)
    assert res.status_code == 200
    case = res.json()
    assert case["applicant_name"] == "Test Candidate"
    assert "digital_trust_score" in case["assessment"]
    assert case["assessment"]["digital_trust_score"] > 0

def test_dashboard_summary_endpoint():
    res = client.get("/api/dashboard")
    assert res.status_code == 200
    data = res.json()
    assert "total_cases" in data
    assert "verified_cases" in data
    assert "flagged_cases" in data
    assert "pending_cases" in data
    assert "average_trust_score" in data
    assert "trend_series" in data
    assert len(data["trend_series"]) == 14
    assert "modules" in data
    assert len(data["modules"]) == 11
    # Check that modules include Document Forensics, Face Match, DigiLocker, etc.
    mod_ids = [m["id"] for m in data["modules"]]
    assert "doc-forensics" in mod_ids
    assert "face-match" in mod_ids
    assert "digilocker" in mod_ids
    assert "audit-ledger" in mod_ids
    assert "xai" in mod_ids

def test_digilocker_simulate_endpoint():
    # 1. Test without consent (must fail with 400)
    no_consent = {
        "applicant_name": "Rajesh Kumar",
        "credential_type": "Aadhaar Card (UIDAI)",
        "document_number": "8899-1122-3344",
        "consent_given": False,
        "simulate_outcome": "success"
    }
    fail_res = client.post("/api/digilocker/simulate", json=no_consent)
    assert fail_res.status_code == 400

    # 2. Test authentic verification simulation
    valid_req = {
        "applicant_name": "Rajesh Kumar",
        "credential_type": "Aadhaar Card (UIDAI)",
        "document_number": "8899-1122-3344",
        "consent_given": True,
        "simulate_outcome": "success"
    }
    res = client.post("/api/digilocker/simulate", json=valid_req)
    assert res.status_code == 200
    data = res.json()
    assert data["is_demo_mode"] is True
    assert "Development & Educational Simulation Sandbox" in data["disclaimer"]
    assert data["verification_status"] == "GENUINE_ATTESTED"
    assert data["signature_valid"] is True
    assert len(data["audit_block_hash"]) == 64

def test_config_update_endpoint():
    update_payload = {
        "weights": {
            "document_forensics": 0.40,
            "biometric_liveness": 0.30,
            "metadata_integrity": 0.15,
            "contextual_behavior": 0.15,
        },
        "thresholds": {
            "low_risk_fast_track": 88.0
        }
    }
    res = client.post("/api/config", json=update_payload)
    assert res.status_code == 200
    data = res.json()
    assert data["weights"]["document_forensics"] == 0.40
    assert data["thresholds"]["low_risk_fast_track"] == 88.0

    # Restore default weights
    client.post(
        "/api/config",
        json={
            "weights": {
                "document_forensics": 0.35,
                "biometric_liveness": 0.30,
                "metadata_integrity": 0.15,
                "contextual_behavior": 0.20,
            },
            "thresholds": {"low_risk_fast_track": 85.0},
        },
    )

def test_reports_generate_endpoint():
    req = {
        "title": "Quarterly Regulatory Digital Trust Audit",
        "report_type": "COMPLIANCE_AUDIT",
        "period": "Last 30 Days",
        "format": "JSON",
        "status_filter": "ALL"
    }
    res = client.post("/api/reports/generate", json=req)
    assert res.status_code == 200
    data = res.json()
    assert data["title"] == req["title"]
    assert "report_id" in data
    assert "compliance_rate" in data
    assert "cases" in data
    assert "audit_block_hash" in data

def test_attach_supplemental_evidence_endpoint():
    # 1. Get an existing case
    cases_res = client.get("/api/cases")
    assert cases_res.status_code == 200
    cases = cases_res.json()
    assert len(cases) > 0
    case_id = cases[0]["case_id"]

    # 2. Attach valid PDF evidence file
    import pypdf
    writer = pypdf.PdfWriter()
    writer.add_blank_page(width=200, height=200)
    pdf_buf = io.BytesIO()
    writer.write(pdf_buf)
    pdf_buf.seek(0)
    files = {
        "evidence_file": ("affidavit.pdf", pdf_buf, "application/pdf")
    }
    data = {
        "evidence_type": "NOTARIZED_AFFIDAVIT",
        "notes": "Verified against state notary database."
    }

    res = client.post(f"/api/cases/{case_id}/evidence", files=files, data=data)
    assert res.status_code == 200
    result = res.json()
    assert result["case_id"] == case_id
    assert "evidence_url" in result
    assert "audit_block_hash" in result
    assert len(result["audit_block_hash"]) == 64


def test_case_search_endpoint():
    # 1. Search for existing applicant / query
    res = client.get("/api/cases/search?q=Aria")
    assert res.status_code == 200
    data = res.json()
    assert isinstance(data, list)
    for c in data:
        assert "Aria".lower() in (
            (c.get("applicant_name") or "") + (c.get("case_id") or "") + (c.get("applicant_id") or "")
        ).lower()

    # 2. Search with limit
    res_limited = client.get("/api/cases/search?q=CASE&limit=2")
    assert res_limited.status_code == 200
    data_limited = res_limited.json()
    assert len(data_limited) <= 2

    # 3. Search with non-matching term
    res_empty = client.get("/api/cases/search?q=NonExistentApplicantTermXYZ123")
    assert res_empty.status_code == 200
    assert res_empty.json() == []

    # 4. Search with empty string returns empty list
    res_blank = client.get("/api/cases/search?q=")
    assert res_blank.status_code == 200
    assert res_blank.json() == []



