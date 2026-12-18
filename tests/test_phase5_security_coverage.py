"""
Phase 5 additional security & rate-limit coverage:
- Rate limits on /api/auth/register, /api/auth/forgot-password, /api/auth/reset-password, and /api/verify/{tid}
"""

import uuid
from fastapi.testclient import TestClient

from main import app
from app.core.user_store import recovery_rate_limiter, register_rate_limiter
import app.api.portal_endpoints as portal_mod

client = TestClient(app)


def test_register_forgot_reset_and_public_verify_rate_limits(monkeypatch):
    # 1. /api/auth/register rate limiting
    monkeypatch.setattr(register_rate_limiter, "max_attempts", 2)
    register_rate_limiter.attempts.clear()
    email_reg = f"rl.reg.{uuid.uuid4().hex[:8]}@example.org"
    try:
        r1 = client.post(
            "/api/auth/register",
            json={
                "email": email_reg,
                "password": "StrongPassword!123",
                "full_name": "Rate Test",
                "terms_accepted": True,
            },
        )
        assert r1.status_code == 200
        r2 = client.post(
            "/api/auth/register",
            json={
                "email": email_reg,
                "password": "StrongPassword!123",
                "full_name": "Rate Test",
                "terms_accepted": True,
            },
        )
        assert r2.status_code == 400
        r3 = client.post(
            "/api/auth/register",
            json={
                "email": email_reg,
                "password": "StrongPassword!123",
                "full_name": "Rate Test",
                "terms_accepted": True,
            },
        )
        assert r3.status_code == 429
        assert "Retry-After" in r3.headers or "retry-after" in r3.headers
    finally:
        register_rate_limiter.attempts.clear()

    # 2. /api/auth/forgot-password & /api/auth/reset-password rate limiting
    monkeypatch.setattr(recovery_rate_limiter, "max_attempts", 2)
    recovery_rate_limiter.attempts.clear()
    email_fp = f"rl.fp.{uuid.uuid4().hex[:8]}@example.org"
    try:
        assert client.post("/api/auth/forgot-password", json={"email": email_fp}).status_code == 200
        assert client.post("/api/auth/forgot-password", json={"email": email_fp}).status_code == 200
        fp_lim = client.post("/api/auth/forgot-password", json={"email": email_fp})
        assert fp_lim.status_code == 429

        recovery_rate_limiter.attempts.clear()
        assert client.post(
            "/api/auth/reset-password",
            json={"token": "bad-tok-1", "new_password": "StrongPassword!123", "confirm_password": "StrongPassword!123"},
        ).status_code == 400
        assert client.post(
            "/api/auth/reset-password",
            json={"token": "bad-tok-2", "new_password": "StrongPassword!123", "confirm_password": "StrongPassword!123"},
        ).status_code == 400
        rp_lim = client.post(
            "/api/auth/reset-password",
            json={"token": "bad-tok-3", "new_password": "StrongPassword!123", "confirm_password": "StrongPassword!123"},
        )
        assert rp_lim.status_code == 429
    finally:
        recovery_rate_limiter.attempts.clear()

    # 3. /api/verify/* public verification lookup rate limiting
    tiny_verify_limiter = portal_mod.create_rate_limiter(max_attempts=2, window_seconds=60)
    monkeypatch.setattr(portal_mod, "_public_verify_limiter", tiny_verify_limiter)
    assert client.get("/api/verify/token/TX-2026-NONEXISTENT").status_code == 200
    assert client.get("/api/verify/status?token=TX-2026-NONEXISTENT").status_code == 200
    v_lim = client.get("/api/verify/token/TX-2026-NONEXISTENT")
    assert v_lim.status_code == 429
    assert "Retry-After" in v_lim.headers or "retry-after" in v_lim.headers
