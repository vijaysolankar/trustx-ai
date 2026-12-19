"""
Render Deployment Readiness Tests:
- FIREBASE_SERVICE_ACCOUNT_JSON single-env-var loading (never from a repo file)
- One-time startup initial admin bootstrap & weak-password refusal
- render.yaml non-secret defaults & sync: false secret verification
- DEPLOY_STEPS.md and /api/health/live GET/HEAD verification
"""

import json
import os
import sys
import types
from pathlib import Path
import pytest
import yaml
from fastapi.testclient import TestClient

from main import app
from app.core.config import settings
from app.core.firebase_credentials import (
    get_firebase_service_account_info,
    initialize_firebase_admin,
)
from app.core.storage import _RestFirestoreClient
from app.core.user_store import UserStore

REPO_ROOT = Path(__file__).resolve().parent.parent
client = TestClient(app)


def _sample_sa_dict() -> dict:
    return {
        "type": "service_account",
        "project_id": "trustx-ai",
        "private_key_id": "key-id-123",
        "private_key": "-----BEGIN PRIVATE KEY-----\\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASC\\n-----END PRIVATE KEY-----\\n",
        "client_email": "trustx-render@trustx-ai.iam.gserviceaccount.com",
        "client_id": "1234567890",
        "token_uri": "https://oauth2.googleapis.com/token",
    }


def test_firebase_credentials_reads_single_env_var_and_rejects_repo_files(monkeypatch):
    sa = _sample_sa_dict()
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)
    monkeypatch.setenv("FIREBASE_SERVICE_ACCOUNT_JSON", json.dumps(sa))

    info = get_firebase_service_account_info()
    assert info is not None
    assert info["project_id"] == "trustx-ai"
    assert info["client_email"] == sa["client_email"]
    assert "\n" in info["private_key"] and "\\n" not in info["private_key"]

    # Must refuse a file path inside FIREBASE_SERVICE_ACCOUNT_JSON
    monkeypatch.setenv("FIREBASE_SERVICE_ACCOUNT_JSON", "service-account.json")
    with pytest.raises(ValueError, match="raw JSON content"):
        get_firebase_service_account_info()

    # Must refuse GOOGLE_APPLICATION_CREDENTIALS pointing inside the repository
    monkeypatch.delenv("FIREBASE_SERVICE_ACCOUNT_JSON", raising=False)
    monkeypatch.setenv("GOOGLE_APPLICATION_CREDENTIALS", str(settings.BASE_DIR / "sa.json"))
    with pytest.raises(ValueError, match="must not be loaded from a file inside the repository"):
        get_firebase_service_account_info()


def test_initialize_firebase_admin_and_rest_client_use_env_json(monkeypatch):
    sa = _sample_sa_dict()
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)
    monkeypatch.setenv("FIREBASE_SERVICE_ACCOUNT_JSON", json.dumps(sa))

    captured = {}

    class _FakeCert:
        def __init__(self, cert_dict):
            captured["cert"] = cert_dict

    fake_creds_mod = types.SimpleNamespace(Certificate=_FakeCert)
    fake_fb_mod = types.SimpleNamespace(
        _apps={},
        credentials=fake_creds_mod,
        initialize_app=lambda cred=None, options=None: captured.update({"cred": cred, "options": options}) or "app",
        get_app=lambda: "app",
    )
    monkeypatch.setitem(sys.modules, "firebase_admin", fake_fb_mod)
    monkeypatch.setitem(sys.modules, "firebase_admin.credentials", fake_creds_mod)

    initialize_firebase_admin()
    assert captured["cert"]["client_email"] == sa["client_email"]
    assert captured["options"] == {"projectId": "trustx-ai"}

    # Also verify _RestFirestoreClient uses service_account.Credentials.from_service_account_info
    rest_captured = {}

    def _fake_from_info(info, scopes=None):
        rest_captured["info"] = info
        rest_captured["scopes"] = scopes
        return types.SimpleNamespace(valid=True, token="tok")

    monkeypatch.setattr("google.oauth2.service_account.Credentials.from_service_account_info", _fake_from_info)
    fs_client = _RestFirestoreClient(project_id="trustx-ai")
    assert fs_client.project_id == "trustx-ai"
    assert rest_captured["info"]["client_email"] == sa["client_email"]
    assert rest_captured["scopes"] == ["https://www.googleapis.com/auth/datastore"]


def test_initial_admin_bootstrap_refuses_weak_passwords_and_reads_once(monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "APP_ENV", "production")
    store = UserStore(user_file=tmp_path / "users.json", reset_file=tmp_path / "resets.json")

    weak_passwords = [
        "Short1!",            # < 12 chars
        "alllowercase12!",    # no uppercase
        "ALLUPPERCASE12!",    # no lowercase
        "NoDigitsHere!!",     # no digit
        "NoSpecial12345",     # no symbol
        "Has Space123!Aa",    # whitespace
        "MyPassword123!@#",   # common substring
        "AdminOps2026!@#",    # contains email local-part "adminops"
    ]
    for bad_pw in weak_passwords:
        monkeypatch.setenv("INITIAL_ADMIN_EMAIL", "adminops@example.org")
        monkeypatch.setenv("INITIAL_ADMIN_PASSWORD", bad_pw)
        with pytest.raises(ValueError) as exc_info:
            store.bootstrap_initial_admin_from_env()
        # Secret value must never be echoed in exception text
        assert bad_pw not in str(exc_info.value)
        assert "INITIAL_ADMIN_PASSWORD" not in os.environ

    # Partial config must fail fast
    monkeypatch.setenv("INITIAL_ADMIN_EMAIL", "adminops@example.org")
    monkeypatch.delenv("INITIAL_ADMIN_PASSWORD", raising=False)
    with pytest.raises(ValueError, match="must be provided together"):
        store.bootstrap_initial_admin_from_env()

    # Strong password creates the first System Administrator and clears env vars
    strong_pw = "K9#vR2!xQ8mZ4@Lp"
    monkeypatch.setenv("INITIAL_ADMIN_EMAIL", "adminops@example.org")
    monkeypatch.setenv("INITIAL_ADMIN_PASSWORD", strong_pw)
    monkeypatch.setenv("INITIAL_ADMIN_NAME", "Primary Ops Admin")

    created = store.bootstrap_initial_admin_from_env()
    assert created is not None
    assert created["email"] == "adminops@example.org"
    assert created["role"] == "System Administrator"
    assert created["full_name"] == "Primary Ops Admin"
    assert store.verify_password(strong_pw, created["password_hash"]) is True
    assert "INITIAL_ADMIN_EMAIL" not in os.environ
    assert "INITIAL_ADMIN_PASSWORD" not in os.environ
    assert "INITIAL_ADMIN_NAME" not in os.environ

    # Subsequent bootstrap call with an existing active admin is a safe no-op
    monkeypatch.setenv("INITIAL_ADMIN_EMAIL", "second@example.org")
    monkeypatch.setenv("INITIAL_ADMIN_PASSWORD", "M7#tN3!wP9vL2@Qz")
    assert store.bootstrap_initial_admin_from_env() is None
    assert store.get_by_email("second@example.org") is None


def test_render_yaml_has_non_secrets_and_sync_false_secrets_and_deploy_docs():
    render_cfg = yaml.safe_load((REPO_ROOT / "render.yaml").read_text(encoding="utf-8"))
    svc = render_cfg["services"][0]
    assert svc["runtime"] == "docker"
    assert svc["plan"] == "free"
    assert svc["healthCheckPath"] == "/api/health/live"

    env_map = {item["key"]: item for item in svc["envVars"]}

    expected_non_secrets = {
        "APP_ENV": "production",
        "DEBUG": "false",
        "ALLOW_DEMO_AUTH": "false",
        "STORAGE_BACKEND": "firestore",
        "RATE_LIMIT_BACKEND": "firestore",
        "SYNC_VIDEO_JOBS": "true",
        "FIREBASE_PROJECT_ID": "trustx-ai",
        "FIREBASE_PROJECT_NUMBER": "929833330216",
        "FIREBASE_APP_CHECK_ENFORCE": "true",
        "PUBLIC_APP_URL": "https://trustx-ai.web.app",
        "GEMINI_MODEL": "gemini-4-hydrogen",
        "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash-lite",
        "ENABLE_RAPIDOCR": "false",
        "ALLOW_AUTOMATED_REJECTION": "false",
        "ALLOW_AUTOMATED_ACCEPTANCE": "false",
    }
    for k, expected_val in expected_non_secrets.items():
        assert k in env_map, f"Missing non-secret {k} in render.yaml"
        assert env_map[k].get("value") == expected_val

    secret_keys = (
        "SECRET_KEY",
        "HASH_SALT",
        "GEMINI_API_KEY",
        "FIREBASE_SERVICE_ACCOUNT_JSON",
        "INITIAL_ADMIN_EMAIL",
        "INITIAL_ADMIN_PASSWORD",
        "INITIAL_ADMIN_NAME",
        "GOOGLE_CLOUD_VISION_API_KEY",
        "SMTP_HOST",
        "SMTP_USERNAME",
        "SMTP_PASSWORD",
        "DIGILOCKER_CLIENT_ID",
        "DIGILOCKER_CLIENT_SECRET",
        "DIGILOCKER_API_ENDPOINT",
        "REDIS_URL",
    )
    for k in secret_keys:
        assert k in env_map, f"Missing secret/override key {k} in render.yaml"
        assert env_map[k].get("sync") is False
        assert "value" not in env_map[k]
        assert "generateValue" not in env_map[k]

    deploy_doc = (REPO_ROOT / "DEPLOY_STEPS.md").read_text(encoding="utf-8")
    for required_section in ("push", "Render", "FIREBASE_SERVICE_ACCOUNT_JSON", "curl", "UptimeRobot", "/api/health/live"):
        assert required_section in deploy_doc

    assert client.get("/api/health/live").json() == {"status": "ok"}
    assert client.head("/api/health/live").status_code == 200
