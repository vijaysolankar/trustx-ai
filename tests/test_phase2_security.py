"""
Phase 2 High-Severity Security Tests:
- No public /data/uploads mount; authenticated /api/files/{kind}/{filename} with traversal & owner checks
- Auth & demo-mode gating on synthetic, digilocker/simulate, and verify/cross-field; rate-limited /audit/verify
- IP+email login lockout, anti-enumeration errors, register/recovery/verify rate limits
- 60-min JWT with jti/iat, logout revocation, refresh flow, security headers, prod CORS & App Check defaults
- Magic-byte upload validation, decompression-bomb protection, and EXIF/GPS stripping across upload endpoints
"""

import io
import os
import uuid
import jwt
import pytest
from PIL import Image
from fastapi.testclient import TestClient

from main import app
from app.core.auth import create_access_token
from app.core.config import Settings, settings
from app.core.file_security import file_owner_registry, MAX_IMAGE_PIXELS
from app.core.user_store import (
    JWT_ALGORITHM,
    JWT_SECRET_KEY,
    audit_verify_rate_limiter,
    login_rate_limiter,
    recovery_rate_limiter,
    register_rate_limiter,
    user_store,
)


VALID_SECRET_A = "x9K2mP8qR4vT7wY1zB5nC3jF6hL0dG4s"
VALID_SECRET_B = "a7D3fG9hJ2kL5mN8pQ1rS4tV7wX0yZ3c"

client = TestClient(app)


def _make_jpeg_bytes(width: int = 80, height: int = 80, with_gps_exif: bool = False) -> bytes:
    img = Image.new("RGB", (width, height), color=(190, 200, 215))
    buf = io.BytesIO()
    if with_gps_exif:
        exif = Image.Exif()
        exif[0x010F] = "TrustXTestCam"
        gps_ifd = exif.get_ifd(0x8825)
        gps_ifd[1] = "N"
        gps_ifd[2] = (37.0, 46.0, 0.0)
        img.save(buf, format="JPEG", exif=exif.tobytes())
    else:
        img.save(buf, format="JPEG")
    return buf.getvalue()


def test_public_uploads_removed_and_authenticated_files_enforced(tmp_path):
    # Public static /data/uploads must not serve files
    public_res = client.get("/data/uploads/nonexistent.jpg")
    assert public_res.status_code == 404

    # Create a real file inside UPLOAD_DIR owned by applicant A
    user_a = user_store.create_user(f"ownera.{uuid.uuid4().hex[:6]}@example.org", "PassWord!123", "Owner A", "Applicant")
    user_b = user_store.create_user(f"otherb.{uuid.uuid4().hex[:6]}@example.org", "PassWord!123", "Other B", "Applicant")
    owner_uid = user_a["id"]
    fname = f"doc_{uuid.uuid4().hex[:12]}.jpg"
    fpath = settings.UPLOAD_DIR / fname
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    fpath.write_bytes(_make_jpeg_bytes())
    file_owner_registry.register(fname, owner_uid)

    try:
        # Unauthenticated -> 401
        assert client.get(f"/api/files/uploads/{fname}").status_code == 401

        # Wrong applicant -> 403
        tok_b = create_access_token(user_b["id"], user_b["email"], "Applicant")
        res_b = client.get(
            f"/api/files/uploads/{fname}",
            headers={"Authorization": f"Bearer {tok_b}"},
        )
        assert res_b.status_code == 403

        # Owner applicant -> 200 with private no-store & nosniff headers
        tok_a = create_access_token(owner_uid, user_a["email"], "Applicant")
        res_a = client.get(
            f"/api/files/uploads/{fname}",
            headers={"Authorization": f"Bearer {tok_a}"},
        )
        assert res_a.status_code == 200
        assert res_a.headers.get("cache-control") == "private, no-store"
        assert res_a.headers.get("x-content-type-options") == "nosniff"

        # Officer -> 200
        tok_off = create_access_token("USR-ACHEN-9921", "officer.chen@trustx.ai", "Senior Trust Officer")
        res_off = client.get(
            f"/api/files/uploads/{fname}",
            headers={"Authorization": f"Bearer {tok_off}"},
        )
        assert res_off.status_code == 200

        # Path traversal & invalid kind blocked
        for bad_path in (
            "/api/files/uploads/..%2Fusers.json",
            "/api/files/uploads/..users.json",
            "/api/files/invalid_kind/test.jpg",
        ):
            r = client.get(bad_path, headers={"Authorization": f"Bearer {tok_off}"})
            assert r.status_code in (400, 403, 404)
    finally:
        if fpath.exists():
            fpath.unlink()


def test_unprotected_endpoints_require_officer_auth_and_demo_mode(monkeypatch):
    monkeypatch.setattr(settings, "APP_ENV", "production")
    monkeypatch.setattr(settings, "ALLOW_DEMO_AUTH", False)

    app_user = user_store.create_user(f"appz.{uuid.uuid4().hex[:6]}@example.org", "PassWord!123", "App Z", "Applicant")
    applicant_tok = create_access_token(app_user["id"], app_user["email"], "Applicant")
    officer_tok = create_access_token("USR-ACHEN-9921", "officer.chen@trustx.ai", "Senior Trust Officer")

    routes = [
        ("GET", "/api/synthetic/personas"),
        ("POST", "/api/synthetic/run-scenario/persona-1-authentic"),
        ("POST", "/api/synthetic/generate-all"),
        ("POST", "/api/digilocker/simulate"),
        ("POST", "/api/verify/cross-field"),
    ]

    for method, url in routes:
        # Unauthenticated -> 401
        r_unauth = client.request(method, url)
        assert r_unauth.status_code == 401, f"{method} {url} -> {r_unauth.status_code}"

        # Applicant -> 403
        r_app = client.request(method, url, headers={"Authorization": f"Bearer {applicant_tok}"})
        assert r_app.status_code == 403, f"{method} {url} for applicant -> {r_app.status_code}"

    # Synthetic & digilocker simulate disabled outside academic_demo even for officer
    for method, url in routes[:4]:
        kwargs = {"headers": {"Authorization": f"Bearer {officer_tok}"}}
        if "digilocker" in url:
            kwargs["json"] = {
                "applicant_name": "Test",
                "credential_type": "Aadhaar",
                "document_number": "1234",
                "consent_given": True,
                "simulate_outcome": "success",
            }
        r_prod = client.request(method, url, **kwargs)
        assert r_prod.status_code == 403


def test_audit_verify_public_read_only_and_rate_limited():
    audit_verify_rate_limiter.attempts.clear()
    try:
        r_get = client.get("/api/audit/verify")
        assert r_get.status_code == 200
        assert r_get.json()["is_valid"] is True

        prev_max = audit_verify_rate_limiter.max_attempts
        audit_verify_rate_limiter.max_attempts = 2
        audit_verify_rate_limiter.attempts.clear()
        try:
            assert client.get("/api/audit/verify").status_code == 200
            assert client.get("/api/audit/verify").status_code == 200
            r_lim = client.get("/api/audit/verify")
            assert r_lim.status_code == 429
        finally:
            audit_verify_rate_limiter.max_attempts = prev_max
            audit_verify_rate_limiter.attempts.clear()
    finally:
        audit_verify_rate_limiter.attempts.clear()


def test_login_progressive_lockout_and_anti_enumeration():
    email = f"lockout.{uuid.uuid4().hex[:8]}@example.org"
    login_rate_limiter.attempts.clear()
    login_rate_limiter._lockouts.clear()
    try:
        # Unknown email & wrong password return identical generic message
        r1 = client.post("/api/auth/login", json={"email": email, "password": "WrongPassword1"})
        assert r1.status_code == 401
        msg_unknown = r1.json()["detail"]

        r2 = client.post(
            "/api/auth/login",
            json={"email": "officer.chen@trustx.ai", "password": "WrongPassword1"},
        )
        assert r2.status_code == 401
        assert r2.json()["detail"] == msg_unknown

        # Remaining failures up to 5 trigger 429 lockout
        for _ in range(3):
            r = client.post("/api/auth/login", json={"email": email, "password": "WrongPassword1"})
            assert r.status_code == 401
        r_lock = client.post("/api/auth/login", json={"email": email, "password": "WrongPassword1"})
        assert r_lock.status_code == 429
        assert "Retry-After" in r_lock.headers or "retry-after" in r_lock.headers

        # Subsequent request while locked also returns 429
        r_still_locked = client.post("/api/auth/login", json={"email": email, "password": "WrongPassword1"})
        assert r_still_locked.status_code == 429
    finally:
        login_rate_limiter.attempts.clear()
        login_rate_limiter._lockouts.clear()


def test_jwt_60min_lifetime_jti_logout_revocation_and_refresh():
    login_rate_limiter.attempts.clear()
    login_rate_limiter._lockouts.clear()
    login_res = client.post(
        "/api/auth/login",
        json={"email": "officer.chen@trustx.ai", "password": "TrustX@2026!", "remember_me": True},
    )
    assert login_res.status_code == 200
    body = login_res.json()
    access_tok = body["access_token"]
    refresh_tok = body["refresh_token"]
    assert refresh_tok

    decoded = jwt.decode(access_tok, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
    assert "jti" in decoded and decoded["jti"]
    assert "iat" in decoded
    # Lifetime must be <= 60 minutes even when remember_me=True
    assert (decoded["exp"] - decoded["iat"]) <= 3605

    # Refresh returns a new access token and revokes old refresh token
    ref_res = client.post("/api/auth/refresh", json={"refresh_token": refresh_tok})
    assert ref_res.status_code == 200
    new_access = ref_res.json()["access_token"]
    assert new_access != access_tok

    # Reusing old refresh token fails (401)
    reuse_ref = client.post("/api/auth/refresh", json={"refresh_token": refresh_tok})
    assert reuse_ref.status_code == 401

    # Logout revokes the access token immediately
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {new_access}"}).status_code == 200
    out_res = client.post("/api/auth/logout", headers={"Authorization": f"Bearer {new_access}"})
    assert out_res.status_code == 200
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {new_access}"}).status_code == 401


def test_security_headers_and_production_defaults(monkeypatch):
    res = client.get("/api/health")
    assert res.headers.get("strict-transport-security")
    assert res.headers.get("x-content-type-options") == "nosniff"
    assert res.headers.get("x-frame-options") == "DENY"
    assert res.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
    assert res.headers.get("content-security-policy")

    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("SECRET_KEY", VALID_SECRET_A)
    monkeypatch.setenv("HASH_SALT", VALID_SECRET_B)
    monkeypatch.delenv("FIREBASE_APP_CHECK_ENFORCE", raising=False)
    monkeypatch.delenv("CORS_ORIGINS", raising=False)
    prod_cfg = Settings()
    assert prod_cfg.FIREBASE_APP_CHECK_ENFORCE is True
    assert all("http://localhost" not in o and "http://127.0.0.1" not in o for o in prod_cfg.CORS_ORIGINS)


def test_upload_validation_magic_bytes_exif_stripping_and_unguessable_filenames():
    officer_tok = create_access_token("USR-ACHEN-9921", "officer.chen@trustx.ai", "Senior Trust Officer")
    headers = {"Authorization": f"Bearer {officer_tok}"}

    # 1. Reject fake JPEG containing HTML/script bytes on /api/assess and /api/verify/cross-field
    fake_jpg = io.BytesIO(b"<html><script>alert(1)</script></html>")
    good_jpg = io.BytesIO(_make_jpeg_bytes(with_gps_exif=True))

    assess_bad = client.post(
        "/api/assess",
        headers=headers,
        files={
            "document": ("spoof.jpg", fake_jpg, "image/jpeg"),
            "selfie": ("selfie.jpg", good_jpg, "image/jpeg"),
        },
        data={"applicant_name": "Bad Payload", "document_number": "123456"},
    )
    assert assess_bad.status_code == 400

    fake_jpg.seek(0)
    cross_bad = client.post(
        "/api/verify/cross-field",
        headers=headers,
        files={"document": ("spoof.jpg", fake_jpg, "image/jpeg")},
        data={"applicant_name": "Bad Payload", "document_number": "123456"},
    )
    assert cross_bad.status_code == 400

    # 2. Valid upload saves with unguessable /api/files/uploads/doc_... filename and strips EXIF GPS
    doc_bytes = _make_jpeg_bytes(220, 160, with_gps_exif=True)
    selfie_bytes = _make_jpeg_bytes(160, 200, with_gps_exif=True)
    assess_ok = client.post(
        "/api/assess",
        headers=headers,
        files={
            "document": ("doc.jpg", io.BytesIO(doc_bytes), "image/jpeg"),
            "selfie": ("selfie.jpg", io.BytesIO(selfie_bytes), "image/jpeg"),
        },
        data={"applicant_name": "Clean Upload", "document_number": "DOC-100200"},
    )
    assert assess_ok.status_code == 200
    case_data = assess_ok.json()
    doc_url = case_data["document_image_url"]
    assert doc_url.startswith("/api/files/uploads/doc_")
    assert case_data["case_id"] not in doc_url

    # Fetch via authenticated route and verify EXIF GPS was stripped
    fetched = client.get(doc_url, headers=headers)
    assert fetched.status_code == 200
    with Image.open(io.BytesIO(fetched.content)) as saved_img:
        exif = saved_img.getexif()
        assert 0x8825 not in exif

    # 3. Evidence endpoint rejects invalid magic bytes too
    ev_bad = client.post(
        f"/api/cases/{case_data['case_id']}/evidence",
        headers=headers,
        files={"file": ("payload.jpg", io.BytesIO(b"MZ_NOT_AN_IMAGE"), "image/jpeg")},
    )
    assert ev_bad.status_code == 400

    # 4. Decompression bomb pixel limit check
    assert MAX_IMAGE_PIXELS == 40_000_000
