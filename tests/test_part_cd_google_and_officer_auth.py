"""
Part C & Part D Authentication Security Tests:
- Google Firebase ID token creates profile with role="Applicant" only (never Officer/Admin)
- Unverified Google account emails are rejected (401)
- Officer login endpoints (/auth/officer/login and /auth/officer/verify) enforce server-side
  role checks, reject applicants with 403 ("This account does not have officer access"),
  record a security audit event, and apply rate limiting / lockout
- Admin role promotion endpoint grants officer access only when called by an Admin
"""

import time
import uuid
from types import SimpleNamespace

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from main import app
from app.core.auth import create_access_token
from app.core.config import settings
from app.core.user_store import login_rate_limiter, user_store
from app.engines.audit_chain import audit_chain

client = TestClient(app)


def _make_google_firebase_token(
    priv_key,
    uid: str,
    email: str,
    *,
    email_verified: bool = True,
    provider: str = "google.com",
):
    now = int(time.time())
    payload = {
        "iss": f"https://securetoken.google.com/{settings.FIREBASE_PROJECT_ID}",
        "aud": settings.FIREBASE_PROJECT_ID,
        "sub": uid,
        "user_id": uid,
        "email": email,
        "email_verified": email_verified,
        "name": "Google Applicant",
        "firebase": {"sign_in_provider": provider},
        "iat": now,
        "exp": now + 3600,
    }
    return jwt.encode(payload, priv_key, algorithm="RS256", headers={"kid": "google-kid-1"})


def test_google_user_gets_applicant_role_only_and_requires_verified_email(monkeypatch):
    priv = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    pub = priv.public_key()
    fake_jwk = SimpleNamespace(get_signing_key_from_jwt=lambda _t: SimpleNamespace(key=pub))

    uid = f"google-uid-{uuid.uuid4().hex[:8]}"
    email = f"guser.{uuid.uuid4().hex[:6]}@gmail.com"
    valid_tok = _make_google_firebase_token(priv, uid, email, email_verified=True)
    unverified_tok = _make_google_firebase_token(priv, f"{uid}-unv", f"unv.{email}", email_verified=False)

    monkeypatch.setattr("app.core.auth.get_firebase_jwk_client", lambda: fake_jwk)

    # 1. Unverified Google email must be rejected
    unv_res = client.post(
        "/api/auth/sync-firebase",
        headers={"Authorization": f"Bearer {unverified_tok}"},
        json={"full_name": "Unverified User", "role": "Applicant"},
    )
    assert unv_res.status_code == 401

    # 2. Even if client requests Officer or Admin role, server creates Applicant only
    sync_res = client.post(
        "/api/auth/sync-firebase",
        headers={"Authorization": f"Bearer {valid_tok}"},
        json={"full_name": "Google Sign-In User", "role": "Senior Trust Officer"},
    )
    assert sync_res.status_code == 200, sync_res.text
    body = sync_res.json()
    assert body["role"] == "Applicant"
    assert user_store.get_by_firebase_uid(uid)["role"] == "Applicant"


def test_officer_login_rejects_applicant_and_logs_security_event(monkeypatch):
    priv = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    pub = priv.public_key()
    fake_jwk = SimpleNamespace(get_signing_key_from_jwt=lambda _t: SimpleNamespace(key=pub))
    monkeypatch.setattr("app.core.auth.get_firebase_jwk_client", lambda: fake_jwk)

    app_email = f"app.officercheck.{uuid.uuid4().hex[:6]}@example.org"
    app_pw = "ApplicantPass#2026"
    app_user = user_store.create_user(app_email, app_pw, "Applicant Probe", "Applicant")

    # 1. Password officer login rejects Applicant with 403 and logs security event
    before_count = len(audit_chain.load_chain())
    res_pw = client.post(
        "/api/auth/officer/login",
        json={"email": app_email, "password": app_pw, "remember_me": True},
    )
    assert res_pw.status_code == 403
    assert "does not have officer access" in res_pw.json()["detail"]

    chain = audit_chain.load_chain()
    assert len(chain) > before_count
    assert chain[-1].event_type == "SECURITY_UNAUTHORIZED_OFFICER_LOGIN"

    # 2. Google officer verify rejects Applicant token with 403
    g_uid = f"google-app-{uuid.uuid4().hex[:8]}"
    g_tok = _make_google_firebase_token(priv, g_uid, f"g.{app_email}", email_verified=True)
    res_g = client.post(
        "/api/auth/officer/verify",
        headers={"Authorization": f"Bearer {g_tok}"},
    )
    assert res_g.status_code == 403
    assert "does not have officer access" in res_g.json()["detail"]

    # 3. Admin promotes account to officer -> officer verify and officer login succeed
    admin_tok = create_access_token("USR-ADMIN-0001", "admin@trustx.ai", "System Administrator")
    promo = client.post(
        f"/api/admin/users/{app_user['id']}/role",
        headers={"Authorization": f"Bearer {admin_tok}"},
        json={"role": "Senior Trust Officer"},
    )
    assert promo.status_code == 200
    assert promo.json()["role"] == "Senior Trust Officer"

    res_ok = client.post(
        "/api/auth/officer/login",
        json={"email": app_email, "password": app_pw, "remember_me": True},
    )
    assert res_ok.status_code == 200
    assert res_ok.json()["user"]["role"] == "Senior Trust Officer"


def test_officer_login_rate_limiting_and_generic_error():
    email = f"ratelimit.off.{uuid.uuid4().hex[:6]}@example.org"
    key = f"testclient:{email}"
    login_rate_limiter.reset(key)
    try:
        for _ in range(5):
            r = client.post(
                "/api/auth/officer/login",
                json={"email": email, "password": "WrongPassword!9"},
            )
            if r.status_code == 401:
                assert "invalid email or password" in r.json()["detail"].lower()
        r_locked = client.post(
            "/api/auth/officer/login",
            json={"email": email, "password": "WrongPassword!9"},
        )
        assert r_locked.status_code == 429
        assert "Retry-After" in r_locked.headers
    finally:
        login_rate_limiter.reset(key)
