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
