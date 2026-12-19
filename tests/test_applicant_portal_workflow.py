"""
TrustX AI - End-to-End Integration Tests for:
1. Applicant & Officer RBAC Portal Separation
2. 10-step Applicant Verification Workflow (Draft -> Submit -> Real OCR/Forensics/Biometrics/Liveness)
3. Unique TrustX ID (TID) & Cryptographic Verification Token Generation
4. Official Letterhead Email Generation across All Lifecycle Events
5. ReportLab PDF Verification Certificate Generation & QR Verification Endpoint
"""

import io
import os
import uuid
import pytest
from PIL import Image, ImageDraw
from fastapi.testclient import TestClient

from main import app
from app.core.verification_store import verification_store
from app.services.email_service import email_service
from app.core.case_store import case_store


client = TestClient(app)


def _create_test_identity_card_bytes(name: str, dob: str, doc_num: str) -> bytes:
    """Create a realistic JPEG credential card image with sharp legible text for real OCR & ELA."""
    img = Image.new("RGB", (900, 560), color=(246, 248, 252))
    draw = ImageDraw.Draw(img)
    draw.rectangle([20, 20, 880, 540], outline=(35, 65, 130), width=4)
    draw.rectangle([20, 20, 880, 105], fill=(35, 65, 130))
    draw.text((48, 48), "REPUBLIC DIGITAL IDENTITY AUTHORITY - AADHAAR CARD", fill=(255, 255, 255))
    draw.rectangle([50, 145, 240, 365], fill=(210, 222, 238), outline=(90, 110, 145), width=2)
    draw.ellipse([105, 175, 185, 255], fill=(175, 145, 125))
    draw.rectangle([90, 265, 200, 355], fill=(70, 95, 140))

    draw.text((280, 155), f"Name: {name}", fill=(20, 25, 35))
    draw.text((280, 210), f"DOB: {dob}", fill=(20, 25, 35))
    draw.text((280, 265), "Gender: Female", fill=(20, 25, 35))
    draw.text((280, 320), f"ID Number: {doc_num}", fill=(20, 25, 35))
    draw.text((280, 375), "Nationality: Indian", fill=(20, 25, 35))
    draw.text((48, 470), "Issued electronically - TrustX Verification Subject Specimen", fill=(80, 90, 105))

    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=92)
    return buf.getvalue()


def _create_test_selfie_bytes() -> bytes:
    """Create a synthetic natural-texture portrait JPEG for real biometric & FFT checks."""
    img = Image.new("RGB", (640, 480), color=(224, 218, 212))
    draw = ImageDraw.Draw(img)
    draw.ellipse([215, 95, 425, 330], fill=(206, 172, 148), outline=(160, 125, 102), width=2)
    draw.ellipse([268, 175, 294, 198], fill=(45, 38, 35))
    draw.ellipse([346, 175, 372, 198], fill=(45, 38, 35))
    draw.arc([285, 245, 355, 285], start=10, end=170, fill=(135, 70, 68), width=3)
    draw.rectangle([190, 335, 450, 475], fill=(55, 82, 120))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=90)
    return buf.getvalue()


@pytest.fixture
def isolated_portal_stores(tmp_path):
    """Isolate verification, token, certificate, and email outbox stores per test."""
    orig_verif = verification_store.verifications_file
    orig_tok = verification_store.tokens_file
    orig_cert = verification_store.certificates_file
    orig_outbox = email_service.outbox_file
    orig_cases_file = case_store.file_path

    verification_store.verifications_file = tmp_path / "verifications.json"
    verification_store.tokens_file = tmp_path / "verification_tokens.json"
    verification_store.certificates_file = tmp_path / "certificates.json"
    verification_store._ensure_stores()

    email_service.outbox_file = tmp_path / "email_outbox.json"
    email_service._ensure_store()

    case_store.file_path = tmp_path / "cases.json"
    case_store._ensure_store()

    yield tmp_path

    verification_store.verifications_file = orig_verif
    verification_store.tokens_file = orig_tok
    verification_store.certificates_file = orig_cert
    email_service.outbox_file = orig_outbox
    case_store.file_path = orig_cases_file


def _register_and_login_applicant(suffix: str, name: str):
    email = f"applicant.{suffix}@trustx-test.org"
    reg_res = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": "ApplicantPass#2026!",
            "full_name": name,
            "role": "Applicant",
            "terms_accepted": True,
        },
    )
    assert reg_res.status_code == 200, reg_res.text
    data = reg_res.json()
    assert data["user"]["role"] == "Applicant"
    return email, data["access_token"], data["user"]


def _login_officer():
    res = client.post(
        "/api/auth/login",
        json={
            "email": "officer.chen@trustx.ai",
            "password": "TrustX@2026!",
        },
    )
    assert res.status_code == 200, res.text
    return res.json()["access_token"], res.json()["user"]


def test_applicant_cannot_access_officer_routes(isolated_portal_stores):
    _, applicant_token, _ = _register_and_login_applicant(uuid.uuid4().hex[:8], "Priya Sharma")
    headers = {"Authorization": f"Bearer {applicant_token}"}

    # All officer-only data & action endpoints must reject Applicant role with 403 Forbidden
    for path in [
        "/api/officer/verifications",
        "/api/cases",
        "/api/dashboard",
        "/api/audit/chain",
    ]:
        res = client.get(path, headers=headers)
        assert res.status_code == 403, f"Expected 403 on {path} for Applicant, got {res.status_code}: {res.text}"

    put_cfg = client.put("/api/config", json={}, headers=headers)
    assert put_cfg.status_code == 403

    # Unauthenticated calls must be rejected with 401
    assert client.get("/api/applicant/verifications").status_code == 401
    assert client.get("/api/officer/verifications").status_code == 401


def test_end_to_end_applicant_verification_tid_token_email_and_pdf_certificate(isolated_portal_stores):
    suffix = uuid.uuid4().hex[:8]
    applicant_name = "Ananya Verma"
    applicant_email, applicant_token, applicant_user = _register_and_login_applicant(suffix, applicant_name)
    applicant_headers = {"Authorization": f"Bearer {applicant_token}"}

    # Registration email with official TrustX AI letterhead must have been generated
    my_emails_res = client.get("/api/notifications/emails", headers=applicant_headers)
    assert my_emails_res.status_code == 200
    reg_emails = my_emails_res.json()["emails"]
    assert any(e["event_type"] == "account_registration" for e in reg_emails)
    reg_email = next(e for e in reg_emails if e["event_type"] == "account_registration")
    assert "TrustX AI – Digital Trust. Safer Tomorrow." in reg_email["html_body"]
    assert applicant_name in reg_email["html_body"]

    # Step 1: Save a Draft application
    draft_res = client.post(
        "/api/applicant/verifications/draft",
        headers=applicant_headers,
        json={
            "applicant_name": applicant_name,
            "date_of_birth": "1996-08-14",
            "gender": "Female",
            "phone": "+91 9876543210",
            "nationality": "Indian",
            "credential_type": "Aadhaar Card",
            "document_number": "1234-5678-9012",
            "consent_given": True,
        },
    )
    assert draft_res.status_code == 200, draft_res.text
    draft_data = draft_res.json()
    assert draft_data["status"] == "Draft"
    app_id = draft_data["application_id"]

    # Step 2: Submit full verification package with real document & selfie images
    doc_bytes = _create_test_identity_card_bytes(applicant_name, "1996-08-14", "1234-5678-9012")
    selfie_bytes = _create_test_selfie_bytes()

    submit_res = client.post(
        "/api/applicant/verifications/submit",
        headers=applicant_headers,
        data={
            "application_id": app_id,
            "applicant_name": applicant_name,
            "date_of_birth": "1996-08-14",
            "gender": "Female",
            "phone": "+91 9876543210",
            "nationality": "Indian",
            "credential_type": "Aadhaar Card",
            "document_number": "1234-5678-9012",
            "consent_given": "true",
        },
        files={
            "document": ("aadhaar.jpg", doc_bytes, "image/jpeg"),
            "selfie": ("selfie.jpg", selfie_bytes, "image/jpeg"),
        },
    )
    assert submit_res.status_code == 200, submit_res.text
    submitted = submit_res.json()

    # Must NEVER auto-verify without officer authorization
    assert submitted["status"] == "Under Review"
    assert submitted["tid"].startswith("TID-")
    assert submitted["token_id"].startswith("VTOK-")
    assert submitted["certificate_eligible"] is False
    assert submitted["document_verification_status"]
    assert submitted["selfie_liveness_status"]
    assert submitted["reviewer_status"] == "Pending Officer Review"

    # Cross-applicant isolation: second applicant cannot read or download this record
    _, other_token, _ = _register_and_login_applicant(f"other{suffix}", "Rohan Mehta")
    other_headers = {"Authorization": f"Bearer {other_token}"}
    assert client.get(f"/api/applicant/verifications/{app_id}", headers=other_headers).status_code == 403
    assert client.get(f"/api/applicant/verifications/{app_id}/certificate/pdf", headers=other_headers).status_code == 403

    # Certificate MUST NOT be downloadable before authorized approval
    pre_cert_res = client.get(
        f"/api/applicant/verifications/{app_id}/certificate/pdf",
        headers=applicant_headers,
    )
    assert pre_cert_res.status_code == 403

    # Public verification endpoint before approval must show valid=False / Under Review with zero PII
    pre_verify = client.get(f"/api/verify/token/{submitted['token_id']}")
    assert pre_verify.status_code == 200
    pre_json = pre_verify.json()
    assert pre_json["valid"] is False
    assert pre_json["status"] == "Under Review"
    assert pre_json["verified_name"] is None
    assert pre_json["credential_type"] is None
    assert pre_json["certificate_id"] is None

    # Malformed token syntax returns HTTP 400
    assert client.get("/api/verify/token/bad$token!").status_code == 400

    # Officer fetches submitted applications & inspects internal vs applicant fields
    officer_token, _ = _login_officer()
    officer_headers = {"Authorization": f"Bearer {officer_token}"}
    officer_list = client.get("/api/officer/verifications", headers=officer_headers)
    assert officer_list.status_code == 200
    assert any(item["application_id"] == app_id for item in officer_list.json())

    # Officer first requests Action Required (with internal note that must remain hidden from applicant)
    secret_internal_note = "CONFIDENTIAL_OFFICER_NOTE_DO_NOT_LEAK_7788"
    action_req_res = client.post(
        f"/api/officer/verifications/{app_id}/decision",
        headers=officer_headers,
        json={
            "status": "Action Required",
            "applicant_feedback": "Please verify clearer utility address if prompted.",
            "internal_reviewer_notes": secret_internal_note,
        },
    )
    assert action_req_res.status_code == 200, action_req_res.text

    # Applicant sees Action Required + applicant_feedback, NEVER internal_reviewer_notes
    app_view_res = client.get(f"/api/applicant/verifications/{app_id}", headers=applicant_headers)
    assert app_view_res.status_code == 200
    assert app_view_res.json()["status"] == "Action Required"
    assert secret_internal_note not in str(app_view_res.json())

    # Officer approves -> Verified & issues Certificate
    approve_res = client.post(
        f"/api/officer/verifications/{app_id}/decision",
        headers=officer_headers,
        json={
            "status": "Verified",
            "applicant_feedback": "Identity verified by authorized TrustX officer.",
            "internal_reviewer_notes": "All document & selfie checks reviewed.",
        },
    )
    assert approve_res.status_code == 200, approve_res.text
    approved = approve_res.json()
    assert approved["status"] == "Verified"
    assert approved["certificate_id"].startswith("CERT-")
    assert approved["certificate_eligible"] is True

    # Applicant downloads real print-ready A4 PDF certificate
    pdf_res = client.get(
        f"/api/applicant/verifications/{app_id}/certificate/pdf",
        headers=applicant_headers,
    )
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"].startswith("application/pdf")
    assert pdf_res.content.startswith(b"%PDF-")
    assert len(pdf_res.content) > 1500

    import pypdf
    pdf_reader = pypdf.PdfReader(io.BytesIO(pdf_res.content))
    assert len(pdf_reader.pages) == 1
    page_box = pdf_reader.pages[0].mediabox
    assert float(page_box.height) > float(page_box.width)  # A4 portrait
    assert 590.0 <= float(page_box.width) <= 600.0
    assert 838.0 <= float(page_box.height) <= 846.0
    extracted_pdf_text = "\n".join(p.extract_text() or "" for p in pdf_reader.pages)
    compact_pdf_text = "".join(extracted_pdf_text.split())
    assert "DIGITAL IDENTITY VERIFICATION CERTIFICATE" in extracted_pdf_text
    assert approved["certificate_id"] in extracted_pdf_text
    assert submitted["tid"] in extracted_pdf_text
    assert submitted["token_id"] in extracted_pdf_text
    assert applicant_name in extracted_pdf_text
    assert f"token={submitted['token_id']}&id={approved['certificate_id']}&tid={submitted['tid']}" in compact_pdf_text

    # Public QR / Token / TID / Certificate ID verification endpoints resolve genuine record
    for lookup in [submitted["token_id"], submitted["tid"], approved["certificate_id"]]:
        pub_res = client.get(f"/api/verify/token/{lookup}")
        assert pub_res.status_code == 200
        pub_json = pub_res.json()
        assert pub_json["valid"] is True
        assert pub_json["status"] == "Verified"
        assert pub_json["tid"] == submitted["tid"]
        assert pub_json["token_id"] == submitted["token_id"]
        assert pub_json["certificate_id"] == approved["certificate_id"]
        assert "token_hash" not in pub_json
        assert "raw_secret" not in pub_json

    # Unknown token resolves with valid=False
    bad_res = client.get("/api/verify/token/VTOK-0000-0000-0000")
    assert bad_res.status_code == 200
    assert bad_res.json()["valid"] is False

    # Verify all official letterhead email events were generated & deduplicated
    emails_before_dup = client.get("/api/notifications/emails", headers=applicant_headers).json()["emails"]
    dup_rec = email_service.send_event_email(
        event_type="certificate_issued",
        recipient_email=applicant_email,
        applicant_name=applicant_name,
        applicant_uid=applicant_user["id"],
        tid=submitted["tid"],
        application_id=app_id,
        verification_status="Verified",
    )
    emails_after = client.get("/api/notifications/emails", headers=applicant_headers).json()["emails"]
    assert len(emails_after) == len(emails_before_dup)
    assert any(e["email_id"] == dup_rec["email_id"] for e in emails_after)

    event_types = {e["event_type"] for e in emails_after}
    assert {
        "account_registration",
        "verification_submitted",
        "document_verification_update",
        "additional_info_required",
        "verification_approved",
        "certificate_issued",
    }.issubset(event_types)

    for item in emails_after:
        assert "TrustX AI – Digital Trust. Safer Tomorrow." in item["html_body"]
        assert "Confidentiality" in item["html_body"]
        assert item["delivery_status"] in ("delivery_pending", "sent")
        assert item["tid"] is not None or item["event_type"] == "account_registration"

    # Officer email outbox & safe retry endpoint (Applicant must get 403)
    assert client.get("/api/officer/emails", headers=applicant_headers).status_code == 403
    assert client.post("/api/officer/emails/retry", headers=applicant_headers).status_code == 403
    retry_res = client.post("/api/officer/emails/retry", headers=officer_headers)
    assert retry_res.status_code == 200
    assert retry_res.json()["smtp_configured"] is False
    assert retry_res.json()["pending_remaining"] >= 1


def test_unique_tid_and_token_generation_never_collides(isolated_portal_stores):
    seen_tids: set[str] = set()
    tids = {verification_store.generate_unique_tid_locked(seen_tids) for _ in range(30)}
    seen_tokens: set[str] = set()
    tokens = set()
    for _ in range(30):
        tok_id, raw_secret, tok_hash = verification_store.generate_unique_token_pair_locked(seen_tokens)
        assert len(raw_secret) >= 32
        assert len(tok_hash) == 64
        assert raw_secret not in tok_hash
        tokens.add(tok_id)
    assert len(tids) == 30
    assert len(tokens) == 30
    assert all(t.startswith("TID-") for t in tids)
    assert all(tok.startswith("VTOK-") for tok in tokens)


def test_rejected_verification_triggers_rejection_email_and_blocks_certificate(isolated_portal_stores):
    suffix = uuid.uuid4().hex[:8]
    _, applicant_token, _ = _register_and_login_applicant(suffix, "Karan Singh")
    applicant_headers = {"Authorization": f"Bearer {applicant_token}"}

    submit_res = client.post(
        "/api/applicant/verifications/submit",
        headers=applicant_headers,
        data={
            "applicant_name": "Karan Singh",
            "credential_type": "PAN Card",
            "document_number": "ABCDE1234F",
            "consent_given": "true",
        },
        files={
            "document": ("pan.jpg", _create_test_identity_card_bytes("Karan Singh", "1994-03-11", "ABCDE1234F"), "image/jpeg"),
            "selfie": ("selfie.jpg", _create_test_selfie_bytes(), "image/jpeg"),
        },
    )
    assert submit_res.status_code == 200
    app_id = submit_res.json()["application_id"]
    token_id = submit_res.json()["token_id"]

    officer_token, _ = _login_officer()
    rej_res = client.post(
        f"/api/officer/verifications/{app_id}/decision",
        headers={"Authorization": f"Bearer {officer_token}"},
        json={
            "status": "Rejected",
            "applicant_feedback": "Document image could not be authenticated.",
            "internal_reviewer_notes": "Rejection reason internal",
        },
    )
    assert rej_res.status_code == 200
    assert rej_res.json()["status"] == "Rejected"
    assert rej_res.json()["certificate_eligible"] is False

    # Certificate remains strictly blocked
    assert client.get(f"/api/applicant/verifications/{app_id}/certificate/pdf", headers=applicant_headers).status_code == 403

    # Token verification returns valid=False with Revoked status
    pub = client.get(f"/api/verify/token/{token_id}").json()
    assert pub["valid"] is False
    assert pub["status"] == "Revoked"

    # Rejection email recorded
    emails = client.get("/api/notifications/emails", headers=applicant_headers).json()["emails"]
    assert any(e["event_type"] == "verification_rejected" for e in emails)


def test_public_verify_expiration_cors_app_check_and_rate_limit(isolated_portal_stores, monkeypatch):
    from app.api import portal_endpoints
    from app.core.config import settings

    # Write a real expired token record into the isolated store
    tokens = verification_store._read_json(verification_store.tokens_file, {})
    expired_tok = "VTOK-EXP1-2020-0001"
    tokens[expired_tok] = {
        "token_id": expired_tok,
        "token_hash": verification_store._hash_secret("expired-secret"),
        "tid": "TID-2020-EXP00001",
        "application_id": "APP-EXP-001",
        "applicant_uid": "USR-EXP-001",
        "applicant_name": "Expired Subject",
        "credential_type": "Passport",
        "status": "Verified",
        "certificate_id": "CERT-2020-EXP00001",
        "expires_at": "2020-01-01T00:00:00Z",
        "revoked": False,
        "created_at": "2019-01-01 00:00:00Z",
        "updated_at": "2019-01-01 00:00:00Z",
    }
    verification_store._write_json(verification_store.tokens_file, tokens)

    # Exempt /api/verify/* even when FIREBASE_APP_CHECK_ENFORCE is enabled, and allow Firebase Hosting CORS origin
    monkeypatch.setattr(settings, "FIREBASE_APP_CHECK_ENFORCE", True)
    res_exp = client.get(
        f"/api/verify/token/{expired_tok}",
        headers={"Origin": "https://trustx-ai.web.app"},
    )
    assert res_exp.status_code == 200
    assert res_exp.headers.get("access-control-allow-origin") == "https://trustx-ai.web.app"
    exp_json = res_exp.json()
    assert exp_json["valid"] is False
    assert exp_json["status"] == "Expired"
    assert exp_json["verified_name"] is None
    assert exp_json["credential_type"] is None

    # Protected routes still enforce App Check when enabled
    blocked = client.get("/api/applicant/verifications")
    assert blocked.status_code == 401

    # Verify rate limiter triggers 429 after max_attempts
    orig_max = portal_endpoints._public_verify_limiter.max_attempts
    portal_endpoints._public_verify_limiter.max_attempts = 2
    portal_endpoints._public_verify_limiter.attempts.clear()
    try:
        assert client.get("/api/verify/status?token=VTOK-0000-0000-0001").status_code == 200
        assert client.get("/api/verify/status?token=VTOK-0000-0000-0002").status_code == 200
        limited = client.get("/api/verify/status?token=VTOK-0000-0000-0003")
        assert limited.status_code == 429
    finally:
        portal_endpoints._public_verify_limiter.max_attempts = orig_max
        portal_endpoints._public_verify_limiter.attempts.clear()
