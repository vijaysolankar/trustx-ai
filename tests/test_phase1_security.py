"""
Phase 1 Critical Security Tests:
- Fail-fast production secret and weight validation
- Default APP_ENV == production and ALLOW_DEMO_AUTH == False
- Zero default seeded users in production
- 401 on unauthenticated /analyze in production or when demo auth is disabled
"""

import io
import json
import pytest
from PIL import Image
from fastapi.testclient import TestClient

from main import app
from app.core.auth import create_access_token
from app.core.config import Settings, settings
from app.core.user_store import UserStore


VALID_SECRET_A = "x9K2mP8qR4vT7wY1zB5nC3jF6hL0dG4s"
VALID_SECRET_B = "a7D3fG9hJ2kL5mN8pQ1rS4tV7wX0yZ3c"


def test_default_app_env_is_production_and_demo_auth_disabled(monkeypatch):
    monkeypatch.delenv("APP_ENV", raising=False)
    monkeypatch.delenv("ALLOW_DEMO_AUTH", raising=False)
    monkeypatch.setenv("SECRET_KEY", VALID_SECRET_A)
    monkeypatch.setenv("HASH_SALT", VALID_SECRET_B)

    cfg = Settings()
    assert cfg.APP_ENV == "production"
    assert cfg.ALLOW_DEMO_AUTH is False


@pytest.mark.parametrize(
    "secret_key,hash_salt",
    [
        ("", VALID_SECRET_B),
        (VALID_SECRET_A, ""),
        ("too-short-secret", VALID_SECRET_B),
        (VALID_SECRET_A, "short-salt"),
        ("academic-trustx-prototype-secret-key-2026", VALID_SECRET_B),
        (VALID_SECRET_A, "academic-salt-trustx-demo"),
        ("prefix-academic-trustx-prototype-secret-key-2026", VALID_SECRET_B),
        (VALID_SECRET_A, "prefix-academic-salt-trustx-demo-suffix"),
    ],
)
def test_production_startup_fails_on_weak_or_default_secrets(monkeypatch, secret_key, hash_salt):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("SECRET_KEY", secret_key)
    monkeypatch.setenv("HASH_SALT", hash_salt)

    with pytest.raises(ValueError):
        Settings()


def test_production_startup_succeeds_with_strong_secrets(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("SECRET_KEY", VALID_SECRET_A)
    monkeypatch.setenv("HASH_SALT", VALID_SECRET_B)

    cfg = Settings()
    assert cfg.APP_ENV == "production"
    assert cfg.SECRET_KEY == VALID_SECRET_A


def test_fusion_weights_validated_at_startup_and_api(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("SECRET_KEY", VALID_SECRET_A)
    monkeypatch.setenv("HASH_SALT", VALID_SECRET_B)

    with pytest.raises(ValueError, match="sum to 1.0"):
        Settings(
            APP_ENV="production",
            SECRET_KEY=VALID_SECRET_A,
            HASH_SALT=VALID_SECRET_B,
            WEIGHT_DOCUMENT_FORENSICS=0.50,
            WEIGHT_BIOMETRIC_LIVENESS=0.30,
            WEIGHT_METADATA_INTEGRITY=0.15,
            WEIGHT_CONTEXTUAL_BEHAVIOR=0.20,
        )

    # Tolerance +/- 0.001 should pass
    ok_cfg = Settings(
        APP_ENV="production",
        SECRET_KEY=VALID_SECRET_A,
        HASH_SALT=VALID_SECRET_B,
        WEIGHT_DOCUMENT_FORENSICS=0.3505,
        WEIGHT_BIOMETRIC_LIVENESS=0.30,
        WEIGHT_METADATA_INTEGRITY=0.15,
        WEIGHT_CONTEXTUAL_BEHAVIOR=0.20,
    )
    assert ok_cfg.WEIGHT_DOCUMENT_FORENSICS == pytest.approx(0.3505)

    client = TestClient(app)
    admin_token = create_access_token(
        user_id="USR-ADMIN-0001",
        email="admin@trustx.ai",
        role="System Administrator",
    )
    headers = {"Authorization": f"Bearer {admin_token}"}

    bad_res = client.post(
        "/api/config",
        headers=headers,
        json={"weights": {"document_forensics": 0.90}},
    )
    assert bad_res.status_code == 422

    # Valid update summing to 1.0 succeeds, then restore defaults
    good_res = client.post(
        "/api/config",
        headers=headers,
        json={
            "weights": {
                "document_forensics": 0.40,
                "biometric_liveness": 0.25,
                "metadata_integrity": 0.15,
                "contextual_behavior": 0.20,
            }
        },
    )
    assert good_res.status_code == 200
    assert good_res.json()["weights"]["document_forensics"] == pytest.approx(0.40)

    restore_res = client.post(
        "/api/config",
        headers=headers,
        json={
            "weights": {
                "document_forensics": 0.35,
                "biometric_liveness": 0.30,
                "metadata_integrity": 0.15,
                "contextual_behavior": 0.20,
            }
        },
    )
    assert restore_res.status_code == 200


def test_production_startup_creates_no_default_users(tmp_path, monkeypatch):
    user_file = tmp_path / "users.json"
    reset_file = tmp_path / "reset_tokens.json"

    monkeypatch.setattr(settings, "APP_ENV", "production")
    store = UserStore(user_file=user_file, reset_file=reset_file)

    assert json.loads(user_file.read_text(encoding="utf-8")) == []
    assert store.get_by_email("officer.chen@trustx.ai") is None
    assert store.get_by_email("admin@trustx.ai") is None
    assert store.get_by_email("analyst.valkyrie@trustx.ai") is None


def test_demo_seeding_uses_env_passwords_only_in_academic_demo(tmp_path, monkeypatch):
    user_file = tmp_path / "users.json"
    reset_file = tmp_path / "reset_tokens.json"

    monkeypatch.setattr(settings, "APP_ENV", "academic_demo")
    monkeypatch.delenv("DEMO_OFFICER_PASSWORD", raising=False)
    monkeypatch.delenv("DEMO_ADMIN_PASSWORD", raising=False)
    monkeypatch.delenv("DEMO_SPECIALIST_PASSWORD", raising=False)

    store_empty = UserStore(user_file=user_file, reset_file=reset_file)
    assert store_empty.get_by_email("officer.chen@trustx.ai") is None

    monkeypatch.setenv("DEMO_OFFICER_PASSWORD", "EnvOfficerPass#99")
    monkeypatch.setenv("DEMO_ADMIN_PASSWORD", "EnvAdminPass#99")
    store_seeded = UserStore(user_file=user_file, reset_file=reset_file)
    officer = store_seeded.get_by_email("officer.chen@trustx.ai")
    admin = store_seeded.get_by_email("admin@trustx.ai")
    assert officer is not None
    assert admin is not None
    assert store_seeded.verify_password("EnvOfficerPass#99", officer["password_hash"])
    assert store_seeded.verify_password("EnvAdminPass#99", admin["password_hash"])


@pytest.mark.parametrize(
    "app_env,allow_demo_auth",
    [
        ("production", False),
        ("production", True),
        ("academic_demo", False),
    ],
)
def test_unauthenticated_analyze_returns_401_without_demo_bypass(monkeypatch, app_env, allow_demo_auth):
    monkeypatch.setattr(settings, "APP_ENV", app_env)
    monkeypatch.setattr(settings, "ALLOW_DEMO_AUTH", allow_demo_auth)

    img = Image.new("RGB", (64, 64), color=(180, 180, 180))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")

    client = TestClient(app)
    for path in (
        "/api/media/analyze",
        "/media/analyze",
        "/api/analysis/analyze",
        "/analysis/analyze",
    ):
        buf.seek(0)
        res = client.post(
            path,
            files={"file": ("sample.jpg", buf, "image/jpeg")},
            data={"consent_given": "true"},
        )
        assert res.status_code == 401, f"{path} returned {res.status_code}: {res.text}"
