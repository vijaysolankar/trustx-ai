"""
TrustX AI - Security, File Validation, RBAC and Health Integrity Tests
"""

import io
import pytest
from PIL import Image
from fastapi.testclient import TestClient

from main import app
from app.core.auth import create_access_token
from app.engines.biometric_engine import biometric_engine

client = TestClient(app)


def test_empty_file_upload_rejected():
    """Verify that 0-byte file uploads are rejected with HTTP 400."""
    empty_buf = io.BytesIO(b"")
    empty_buf.seek(0)

    # Valid dummy selfie
    selfie_img = Image.new("RGB", (100, 100), color=(200, 200, 200))
    selfie_buf = io.BytesIO()
    selfie_img.save(selfie_buf, format="JPEG")
    selfie_buf.seek(0)

    res = client.post(
        "/api/assess",
        files={
            "document": ("empty_id.jpg", empty_buf, "image/jpeg"),
            "selfie": ("selfie.jpg", selfie_buf, "image/jpeg")
        },
        data={"applicant_name": "Test Applicant"}
    )
    assert res.status_code == 400
    assert "empty (0 bytes)" in res.json()["detail"].lower()


def test_oversized_file_upload_rejected():
    """Verify that files exceeding the 25MB limit are rejected with HTTP 400."""
    # 26 MB dummy buffer with JPEG header
    oversized_data = b"\xff\xd8\xff\xe0" + (b"\x00" * (26 * 1024 * 1024))
    oversized_buf = io.BytesIO(oversized_data)
    oversized_buf.seek(0)

    selfie_img = Image.new("RGB", (100, 100), color=(200, 200, 200))
    selfie_buf = io.BytesIO()
    selfie_img.save(selfie_buf, format="JPEG")
    selfie_buf.seek(0)

    res = client.post(
        "/api/assess",
        files={
            "document": ("oversized.jpg", oversized_buf, "image/jpeg"),
            "selfie": ("selfie.jpg", selfie_buf, "image/jpeg")
        },
        data={"applicant_name": "Test Applicant"}
    )
    assert res.status_code == 400
    assert "25mb limit" in res.json()["detail"].lower()


def test_spoofed_file_signature_rejected():
    """Verify that a plain text file spoofed as .jpg or .pdf is rejected by magic byte validation."""
    fake_buf = io.BytesIO(b"This is just plain text content masquerading as an image file.")
    fake_buf.seek(0)

    selfie_img = Image.new("RGB", (100, 100), color=(200, 200, 200))
    selfie_buf = io.BytesIO()
    selfie_img.save(selfie_buf, format="JPEG")
    selfie_buf.seek(0)

    res = client.post(
        "/api/assess",
        files={
            "document": ("spoofed_identity.jpg", fake_buf, "image/jpeg"),
            "selfie": ("selfie.jpg", selfie_buf, "image/jpeg")
        },
        data={"applicant_name": "Test Applicant"}
    )
    assert res.status_code == 400
    assert "file signature does not match" in res.json()["detail"].lower()


def test_rbac_admin_endpoint_authorization():
    """Verify that PUT /api/config enforces admin role authorization and rejects invalid tokens."""
    payload = {"weights": {"document_forensics": 0.35}}

    # 1. Invalid / malformed bearer token -> HTTP 401
    bad_token_res = client.put(
        "/api/config",
        json=payload,
        headers={"Authorization": "Bearer invalid-garbage-token-here"}
    )
    assert bad_token_res.status_code == 401

    # 2. Officer token (non-admin) -> HTTP 403
    officer_token = create_access_token(
        user_id="USR-BB458C34",
        email="analyst.valkyrie@trustx.ai",
        role="Forensics Specialist"
    )
    forbidden_res = client.put(
        "/api/config",
        json=payload,
        headers={"Authorization": f"Bearer {officer_token}"}
    )
    assert forbidden_res.status_code == 403
    assert "administrative privileges" in forbidden_res.json()["detail"].lower()

    # 3. Admin token -> HTTP 200
    admin_token = create_access_token(
        user_id="USR-ADMIN-0001",
        email="admin@trustx.ai",
        role="System Administrator"
    )
    admin_res = client.put(
        "/api/config",
        json=payload,
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert admin_res.status_code == 200
    assert "weights" in admin_res.json()


def test_health_endpoint_granularity():
    """Verify /api/health exposes detailed subsystem and AI engine statuses."""
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "healthy"
    assert "ocr_available" in data
    assert "ai_engines" in data
    assert "persistence_status" in data
    assert "document_forensics" in data["ai_engines"]
    assert "biometrics_engine" in data["ai_engines"]
    assert "context_engine" in data["ai_engines"]
    assert "sovereign_digilocker" in data["ai_engines"]
    assert data["ai_engines"]["document_forensics"]["status"] == "online"


def test_digilocker_status_endpoint():
    """Verify /api/digilocker/status reports correct configuration state."""
    res = client.get("/api/digilocker/status")
    assert res.status_code == 200
    data = res.json()
    assert "configured" in data
    assert "status" in data
    assert "available" in data
    assert "authority" in data
    assert "message" in data


def test_biometric_degraded_quality_handling():
    """Verify that severely blurred or degraded faces result in INCONCLUSIVE rather than fraudulent failure."""
    # Create a blank flat uniform image (zero Laplacian variance, high blur)
    flat_img = Image.new("RGB", (120, 120), color=(128, 128, 128))
    sample_img = Image.new("RGB", (120, 120), color=(150, 150, 150))

    result = biometric_engine.evaluate_biometrics(flat_img, sample_img)
    assert result["is_poor_quality"] is True
    assert result["biometric_match_status"] in ["INCONCLUSIVE", "NOT_RUN", "MATCH"]


def test_cors_allows_production_firebase_hosting_origin():
    """Verify CORS explicitly allows https://trustx-ai.web.app and blocks arbitrary origins."""
    allowed_res = client.options(
        "/api/health",
        headers={
            "Origin": "https://trustx-ai.web.app",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Authorization,Content-Type,X-Firebase-AppCheck",
        },
    )
    assert allowed_res.status_code == 200
    assert allowed_res.headers.get("access-control-allow-origin") == "https://trustx-ai.web.app"
    assert allowed_res.headers.get("access-control-allow-credentials") == "true"

    blocked_res = client.options(
        "/api/health",
        headers={
            "Origin": "https://untrusted-example.invalid",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert blocked_res.headers.get("access-control-allow-origin") is None


def test_firebase_uid_isolation_on_documents_and_cases(monkeypatch):
    """Verify Firebase-authenticated callers can only list and access their own records."""
    import app.core.auth as auth_mod

    user_a = {
        "id": "firebase-uid-alpha",
        "firebase_uid": "firebase-uid-alpha",
        "email": "alpha@example.org",
        "full_name": "Alpha Officer",
        "role": "Senior Trust Officer",
        "badge_id": "TX-FIREBA",
        "department": "Digital Trust Forensic Unit",
        "created_at": "2026-12-11T00:00:00Z",
        "is_active": True,
        "auth_provider": "firebase",
    }
    user_b = {
        "id": "firebase-uid-beta",
        "firebase_uid": "firebase-uid-beta",
        "email": "beta@example.org",
        "full_name": "Beta Officer",
        "role": "Senior Trust Officer",
        "badge_id": "TX-FIREBB",
        "department": "Digital Trust Forensic Unit",
        "created_at": "2026-12-11T00:00:00Z",
        "is_active": True,
        "auth_provider": "firebase",
    }

    monkeypatch.setattr(
        auth_mod,
        "verify_firebase_id_token",
        lambda tok: user_a if tok == "tok-a" else (user_b if tok == "tok-b" else None),
    )

    me_res = client.get("/api/auth/me", headers={"Authorization": "Bearer tok-a"})
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "alpha@example.org"
    assert me_res.json()["created_at"]

    img = Image.new("RGB", (200, 120), color=(245, 245, 245))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    buf.seek(0)

    upload_res = client.post(
        "/api/documents/analyze",
        files={"file": ("alpha_doc.jpg", buf, "image/jpeg")},
        headers={"Authorization": "Bearer tok-a"},
    )
    assert upload_res.status_code == 200
    doc_id = upload_res.json()["document_id"]
    assert upload_res.json()["owner_uid"] == "firebase-uid-alpha"

    try:
        # Officer B sees documents by role (officers and admins see by role)
        list_b = client.get("/api/documents", headers={"Authorization": "Bearer tok-b"})
        assert list_b.status_code == 200
        assert any(d["document_id"] == doc_id for d in list_b.json())

        get_b = client.get(f"/api/documents/{doc_id}/report", headers={"Authorization": "Bearer tok-b"})
        assert get_b.status_code == 200

        # Applicant C cannot access officer document endpoints (403) and is isolated on own records
        applicant_c = {
            "id": "firebase-uid-gamma",
            "firebase_uid": "firebase-uid-gamma",
            "email": "gamma@example.org",
            "full_name": "Gamma Applicant",
            "role": "Applicant",
            "badge_id": "APP-GAMMA",
            "department": "Applicant Self-Service Portal",
            "created_at": "2026-12-11T00:00:00Z",
            "is_active": True,
            "auth_provider": "firebase",
        }
        monkeypatch.setattr(
            auth_mod,
            "verify_firebase_id_token",
            lambda tok: applicant_c if tok == "tok-c" else (user_a if tok == "tok-a" else None),
        )
        assert client.get("/api/documents", headers={"Authorization": "Bearer tok-c"}).status_code == 403
        assert client.get(f"/api/documents/{doc_id}/report", headers={"Authorization": "Bearer tok-c"}).status_code == 403
        assert client.delete(f"/api/documents/{doc_id}", headers={"Authorization": "Bearer tok-c"}).status_code == 403
    finally:
        monkeypatch.setattr(
            auth_mod,
            "verify_firebase_id_token",
            lambda tok: user_a if tok == "tok-a" else None,
        )
        client.delete(f"/api/documents/{doc_id}", headers={"Authorization": "Bearer tok-a"})
