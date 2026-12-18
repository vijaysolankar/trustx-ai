"""
TrustX AI - Final Release Readiness & Integration Tests
Covers:
1. Official TrustX AI Email Letterhead consistency across all 7 lifecycle events
2. SMTP Mode A (mocked STARTTLS delivery) & Mode B (delivery_pending outbox + retry endpoint)
3. Officer PDF Certificate inspection & Certificate Revocation invalidating PDF + QR verification
4. Query cross-check (?token=...&id=...) mismatch protection on public verification
5. Backend RBAC & production security hardening (no admin self-registration, no prod reset_token leak)
"""

import io
import os
import uuid
import smtplib
import pytest
from PIL import Image, ImageDraw
from fastapi.testclient import TestClient

from main import app
from app.core.config import settings
from app.core.verification_store import verification_store
from app.services.email_service import email_service, EMAIL_EVENTS
from app.services.certificate_pdf_service import certificate_pdf_service
from app.core.case_store import case_store


client = TestClient(app)


def _create_doc_bytes(name: str) -> bytes:
    img = Image.new("RGB", (800, 500), color=(246, 248, 252))
    draw = ImageDraw.Draw(img)
    draw.rectangle([20, 20, 780, 480], outline=(35, 65, 130), width=4)
    draw.text((40, 45), "DIGITAL IDENTITY AUTHORITY", fill=(35, 65, 130))
    draw.text((40, 120), f"Name: {name}", fill=(20, 25, 35))
    draw.text((40, 165), "DOB: 1995-04-12", fill=(20, 25, 35))
    draw.text((40, 210), "ID Number: 9988 7766 5544", fill=(20, 25, 35))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=92)
    return buf.getvalue()


def _create_selfie_bytes() -> bytes:
    img = Image.new("RGB", (480, 360), color=(224, 218, 212))
    draw = ImageDraw.Draw(img)
    draw.ellipse([160, 70, 320, 240], fill=(206, 172, 148), outline=(140, 110, 90), width=2)
    draw.ellipse([200, 130, 220, 148], fill=(40, 35, 30))
    draw.ellipse([260, 130, 280, 148], fill=(40, 35, 30))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=90)
    return buf.getvalue()


@pytest.fixture
def isolated_stores(tmp_path):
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


def _register_applicant(suffix: str, name: str):
    email = f"final.{suffix}@trustx-test.org"
    res = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": "ApplicantPass#2026!",
            "full_name": name,
            "role": "Applicant",
            "terms_accepted": True,
        },
    )
    assert res.status_code == 200, res.text
    return email, res.json()["access_token"], res.json()["user"]


def _login_officer():
    res = client.post(
        "/api/auth/login",
        json={"email": "officer.chen@trustx.ai", "password": "TrustX@2026!"},
    )
    assert res.status_code == 200, res.text
    return res.json()["access_token"], res.json()["user"]


def test_all_seven_email_events_consistent_letterhead_and_dynamic_env(isolated_stores, monkeypatch):
    monkeypatch.setenv("PUBLIC_APP_URL", "https://custom-portal.example.org")
    monkeypatch.setenv("SUPPORT_CONTACT_EMAIL", "support@custom-portal.example.org")
    monkeypatch.delenv("SMTP_HOST", raising=False)

    expected_events = [
        "account_registration",
        "verification_submitted",
        "document_verification_update",
        "additional_info_required",
        "verification_approved",
        "verification_rejected",
        "certificate_issued",
    ]
    assert set(EMAIL_EVENTS.keys()) == set(expected_events)

    for ev in expected_events:
        res = email_service.send_event_email(
            event_type=ev,
            recipient_email="holder@example.org",
            applicant_name="Jordan <script>alert(1)</script> Patel",
            applicant_uid="USR-TEST-01",
            tid="TID-2026-ABCD1234",
            application_id="APP-TEST-01",
            verification_status="Verified",
        )
        assert res["delivery_status"] == "delivery_pending"
        html_body = res["html_body"]
        assert "TrustX AI" in html_body
        assert "https://custom-portal.example.org" in html_body
        assert "support@custom-portal.example.org" in html_body
        assert "@media only screen" in html_body
        assert "<script>" not in html_body  # HTML escaped
        assert "TID-2026-ABCD1234" in html_body


def test_smtp_delivery_mode_a_and_officer_retry(isolated_stores, monkeypatch):
    monkeypatch.delenv("SMTP_HOST", raising=False)
    queued = email_service.send_event_email(
        event_type="verification_submitted",
        recipient_email="modeb@example.org",
        applicant_name="Aarav Nair",
        applicant_uid="USR-MODEB",
        tid="TID-2026-MODEB001",
        application_id="APP-MODEB-1",
    )
    assert queued["delivery_status"] == "delivery_pending"

    officer_token, _ = _login_officer()
    officer_headers = {"Authorization": f"Bearer {officer_token}"}

    # Officer inspects outbox before SMTP is configured
    outbox_res = client.get("/api/officer/emails", headers=officer_headers)
    assert outbox_res.status_code == 200
    assert outbox_res.json()["smtp_configured"] is False
    assert outbox_res.json()["count"] >= 1

    # Mock smtplib.SMTP to verify STARTTLS Port 587 flow when SMTP env vars are configured
    sent_calls = []

    class DummySMTP:
        def __init__(self, host, port, timeout=10):
            sent_calls.append(("init", host, port))

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def starttls(self):
            sent_calls.append(("starttls",))

        def login(self, user, password):
            sent_calls.append(("login", user))

        def sendmail(self, from_addr, to_addrs, msg_str):
            sent_calls.append(("sendmail", from_addr, list(to_addrs)))

    monkeypatch.setenv("SMTP_HOST", "smtp.example.org")
    monkeypatch.setenv("SMTP_PORT", "587")
    monkeypatch.setenv("SMTP_USERNAME", "mailer@trustx.ai")
    monkeypatch.setenv("SMTP_PASSWORD", "app-secret")
    monkeypatch.setenv("SMTP_FROM_EMAIL", "noreply@trustx.ai")
    monkeypatch.setenv("SMTP_USE_TLS", "true")
    monkeypatch.setattr(smtplib, "SMTP", DummySMTP)

    retry_res = client.post("/api/officer/emails/retry", headers=officer_headers)
    assert retry_res.status_code == 200, retry_res.text
    payload = retry_res.json()
    assert payload["smtp_configured"] is True
    assert payload["attempted"] == 1
    assert payload["sent"] == 1
    assert payload["failed"] == 0
    assert payload["pending_remaining"] == 0
    assert ("starttls",) in sent_calls
    assert ("login", "mailer@trustx.ai") in sent_calls
    assert ("sendmail", "noreply@trustx.ai", ["modeb@example.org"]) in sent_calls


def test_certificate_revocation_pdf_security_and_qr_id_crosscheck(isolated_stores, monkeypatch):
    monkeypatch.setenv("PUBLIC_APP_URL", "https://trustx-ai.web.app")
    suffix = uuid.uuid4().hex[:8]
    _, app_token, _ = _register_applicant(suffix, "Meera Krishnan")
    app_headers = {"Authorization": f"Bearer {app_token}"}
    officer_token, _ = _login_officer()
    officer_headers = {"Authorization": f"Bearer {officer_token}"}

    # Submit full verification package
    doc_bytes = _create_doc_bytes("Meera Krishnan")
    selfie_bytes = _create_selfie_bytes()
    sub_res = client.post(
        "/api/applicant/verifications/submit",
        headers=app_headers,
        data={
            "applicant_name": "Meera Krishnan",
            "applicant_email": f"final.{suffix}@trustx-test.org",
            "date_of_birth": "1995-04-12",
            "credential_type": "Aadhaar Card",
            "document_number": "998877665544",
            "consent_given": "true",
        },
        files={
            "document": ("id.jpg", doc_bytes, "image/jpeg"),
            "selfie": ("selfie.jpg", selfie_bytes, "image/jpeg"),
        },
    )
    assert sub_res.status_code == 200, sub_res.text
    app_id = sub_res.json()["application_id"]
    tid = sub_res.json()["tid"]
    token_id = sub_res.json()["token_id"]

    # Approve verification -> generates CERT ID
    approve_res = client.post(
        f"/api/officer/verifications/{app_id}/decision",
        headers=officer_headers,
        json={"status": "Verified", "applicant_feedback": "Verified cleanly."},
    )
    assert approve_res.status_code == 200, approve_res.text
    cert_id = approve_res.json()["certificate_id"]
    assert cert_id

    # Verify QR URL builder embeds PUBLIC_APP_URL + token + id + tid
    cert_rec = verification_store.get_certificate_by_application(app_id)
    assert cert_rec is not None
    qr_url = certificate_pdf_service.build_verification_url(cert_rec)
    assert qr_url.startswith("https://trustx-ai.web.app/verify?")
    assert f"token={token_id}" in qr_url
    assert f"id={cert_id}" in qr_url

    # Officer PDF download succeeds while active
    off_pdf = client.get(f"/api/officer/verifications/{app_id}/certificate/pdf", headers=officer_headers)
    assert off_pdf.status_code == 200
    assert off_pdf.content.startswith(b"%PDF")

    # Mismatched cert ID parameter fails QR verification cleanly
    mismatch = client.get(f"/api/verify/token/{token_id}?id=CERT-WRONG-0000")
    assert mismatch.status_code == 200
    assert mismatch.json()["valid"] is False
    assert mismatch.json()["status"] == "Invalid"

    # Correct token + id succeeds cleanly
    valid_qr = client.get(f"/api/verify/status?token={token_id}&id={cert_id}")
    assert valid_qr.status_code == 200
    assert valid_qr.json()["valid"] is True
    assert valid_qr.json()["status"] == "Verified"

    # Applicant cannot call revoke endpoint (403)
    denied = client.post(
        f"/api/officer/verifications/{app_id}/revoke",
        headers=app_headers,
        json={"reason": "Attempted unauthorized revocation"},
    )
    assert denied.status_code == 403

    # Officer revokes issued certificate
    revoked_res = client.post(
        f"/api/officer/verifications/{app_id}/revoke",
        headers=officer_headers,
        json={"reason": "Document reported compromised post-issuance."},
    )
    assert revoked_res.status_code == 200, revoked_res.text
    assert revoked_res.json()["status"] == "Rejected"
    assert revoked_res.json()["certificate_eligible"] is False

    # PDF downloads are blocked immediately after revocation
    blocked_app_pdf = client.get(f"/api/applicant/verifications/{app_id}/certificate/pdf", headers=app_headers)
    assert blocked_app_pdf.status_code in (403, 404)
    blocked_off_pdf = client.get(f"/api/officer/verifications/{app_id}/certificate/pdf", headers=officer_headers)
    assert blocked_off_pdf.status_code in (403, 404)

    # Public QR check reports Revoked with no PII leaked
    rev_qr = client.get(f"/api/verify/token/{tid}")
    assert rev_qr.status_code == 200
    assert rev_qr.json()["valid"] is False
    assert rev_qr.json()["status"] == "Revoked"
    assert rev_qr.json()["verified_name"] is None


def test_security_blocks_admin_self_registration_and_prod_reset_token_leak(isolated_stores, monkeypatch):
    reg = client.post(
        "/api/auth/register",
        json={
            "email": f"attacker.{uuid.uuid4().hex[:6]}@example.com",
            "password": "StrongPassword#2026!",
            "full_name": "Escalation Tester",
            "role": "System Administrator",
            "terms_accepted": True,
        },
    )
    assert reg.status_code == 400
    assert "not permitted" in reg.json()["detail"].lower()

    monkeypatch.setattr(settings, "APP_ENV", "production")
    monkeypatch.delenv("SMTP_HOST", raising=False)
    fp = client.post(
        "/api/auth/forgot-password",
        json={"email": "officer.chen@trustx.ai"},
    )
    assert fp.status_code == 200, fp.text
    assert fp.json()["reset_token"] is None
    assert fp.json()["delivery_method"] != "simulation_sandbox"
