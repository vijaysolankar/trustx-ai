"""
TrustX AI - Firebase App Check Verification Tests
Verifies real cryptographic RS256 JWT validation, rejection of missing/invalid tokens,
and enforcement middleware behavior.
"""

import time
from types import SimpleNamespace
from unittest.mock import patch

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from main import app
from app.core.config import settings
from app.core.app_check import verify_app_check_token

client = TestClient(app)


def _generate_rsa_pair():
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_key = private_key.public_key()
    return private_key, public_key


def _mint_app_check_jwt(private_key, *, iss=None, aud=None, exp_offset=3600, sub="1:929833330216:web:05c192c945beb05ecef71d"):
    now = int(time.time())
    payload = {
        "iss": iss or f"https://firebaseappcheck.googleapis.com/{settings.FIREBASE_PROJECT_NUMBER}",
        "aud": aud if aud is not None else [f"projects/{settings.FIREBASE_PROJECT_NUMBER}"],
        "sub": sub,
        "iat": now,
        "exp": now + exp_offset,
    }
    return jwt.encode(payload, private_key, algorithm="RS256", headers={"kid": "test-kid-1"})


def test_health_includes_app_check_config():
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert "app_check" in data
    assert data["app_check"]["project_id"] == "trustx-ai"
    assert data["app_check"]["project_number"] == "929833330216"
    assert data["app_check"]["configured"] is True


def test_app_check_verify_rejects_missing_and_malformed_tokens():
    res_missing = client.post("/api/security/app-check/verify")
    assert res_missing.status_code == 401
    assert res_missing.json()["verified"] is False

    res_bad = client.post(
        "/api/security/app-check/verify",
        headers={"X-Firebase-AppCheck": "not-a-valid-jwt"},
    )
    assert res_bad.status_code == 401
    assert res_bad.json()["verified"] is False
    assert "Malformed" in res_bad.json()["error"]


def test_app_check_verify_accepts_valid_rs256_and_rejects_expired_or_wrong_audience():
    priv, pub = _generate_rsa_pair()
    valid_token = _mint_app_check_jwt(priv)
    expired_token = _mint_app_check_jwt(priv, exp_offset=-60)
    wrong_aud_token = _mint_app_check_jwt(priv, aud=["projects/000000000000"])
    wrong_iss_token = _mint_app_check_jwt(priv, iss="https://evil.example.com/123")

    fake_jwk_client = SimpleNamespace(
        get_signing_key_from_jwt=lambda _tok: SimpleNamespace(key=pub)
    )

    with patch("app.core.app_check.get_jwk_client", return_value=fake_jwk_client):
        res_ok = client.post(
            "/api/security/app-check/verify",
            headers={"X-Firebase-AppCheck": valid_token},
        )
        assert res_ok.status_code == 200
        body = res_ok.json()
        assert body["verified"] is True
        assert body["app_id"] == "1:929833330216:web:05c192c945beb05ecef71d"

        res_exp = client.post(
            "/api/security/app-check/verify",
            json={"token": expired_token},
        )
        assert res_exp.status_code == 401
        assert res_exp.json()["verified"] is False

        res_aud = client.post(
            "/api/security/app-check/verify",
            headers={"X-Firebase-AppCheck": wrong_aud_token},
        )
        assert res_aud.status_code == 401
        assert res_aud.json()["verified"] is False

        res_iss = client.post(
            "/api/security/app-check/verify",
            headers={"X-Firebase-AppCheck": wrong_iss_token},
        )
        assert res_iss.status_code == 401
        assert res_iss.json()["verified"] is False


def test_app_check_enforcement_middleware_blocks_unverified_requests():
    priv, pub = _generate_rsa_pair()
    valid_token = _mint_app_check_jwt(priv)
    fake_jwk_client = SimpleNamespace(
        get_signing_key_from_jwt=lambda _tok: SimpleNamespace(key=pub)
    )

    prev_enforce = settings.FIREBASE_APP_CHECK_ENFORCE
    settings.FIREBASE_APP_CHECK_ENFORCE = True
    try:
        with patch("app.core.app_check.get_jwk_client", return_value=fake_jwk_client):
            # Health endpoint remains reachable for probes
            health_res = client.get("/api/health")
            assert health_res.status_code == 200

            # Protected route without token must be rejected AND preserve CORS headers
            blocked_res = client.get(
                "/api/cases",
                headers={"Origin": "https://trustx-ai.web.app"},
            )
            assert blocked_res.status_code == 401
            assert blocked_res.json()["app_check_verified"] is False
            assert blocked_res.headers.get("access-control-allow-origin") == "https://trustx-ai.web.app"
            assert blocked_res.headers.get("access-control-allow-credentials") == "true"

            # Protected route with valid RS256 App Check token succeeds
            allowed_res = client.get(
                "/api/cases",
                headers={"X-Firebase-AppCheck": valid_token},
            )
            assert allowed_res.status_code == 200
    finally:
        settings.FIREBASE_APP_CHECK_ENFORCE = prev_enforce


def test_verify_app_check_token_helper_rejects_empty():
    assert verify_app_check_token(None)["verified"] is False
    assert verify_app_check_token("")["verified"] is False
