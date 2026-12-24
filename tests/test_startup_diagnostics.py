"""
Tests for Render Free startup diagnostics:
- Single-line startup errors naming the missing/weak/invalid env var, never its value
- STORAGE_BACKEND=firestore with no service-account JSON starts in read-only mode
  (logs one warning, blocks writes, does not crash, reports read_only in /api/health/ready)
- /api/health/live responds in a fresh process before any heavy imports or DB connections
- PORT env var binding parser validates PORT cleanly without echoing bad values
"""

import logging
import os
import subprocess
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, format_startup_error, settings
from app.core.storage import FirestoreStorageRepository, ReadOnlyStorageError
from app.engines.audit_chain import AuditChain
from main import _parse_bind_port, app

REPO_ROOT = Path(__file__).resolve().parent.parent
VALID_SECRET_A = "x9K2mP8qR4vT7wY1zB5nC3jF6hL0dG4s"
VALID_SECRET_B = "a7D3fG9hJ2kL5mN8pQ1rS4tV7wX0yZ3c"


@pytest.mark.parametrize(
    "env_overrides,expected_var",
    [
        ({"SECRET_KEY": ""}, "SECRET_KEY"),
        ({"SECRET_KEY": "tiny-weak-secret-123"}, "SECRET_KEY"),
        ({"SECRET_KEY": "academic-trustx-prototype-secret-key-2026"}, "SECRET_KEY"),
        ({"HASH_SALT": ""}, "HASH_SALT"),
        ({"HASH_SALT": "tiny-weak-salt-456"}, "HASH_SALT"),
        ({"HASH_SALT": "academic-salt-trustx-demo"}, "HASH_SALT"),
        ({"STORAGE_BACKEND": "json"}, "STORAGE_BACKEND"),
        ({"PORT": "not-a-number-xyz"}, "PORT"),
        ({"WEIGHT_DOCUMENT_FORENSICS": "not-a-float-xyz"}, "WEIGHT_DOCUMENT_FORENSICS"),
        ({"WEIGHT_DOCUMENT_FORENSICS": "1.5"}, "WEIGHT_DOCUMENT_FORENSICS"),
        ({"WEIGHT_DOCUMENT_FORENSICS": "0.50"}, "WEIGHT_DOCUMENT_FORENSICS"),
    ],
)
def test_startup_errors_are_one_line_and_never_echo_values(monkeypatch, env_overrides, expected_var):
    base_env = {
        "APP_ENV": "production",
        "SECRET_KEY": VALID_SECRET_A,
        "HASH_SALT": VALID_SECRET_B,
        "STORAGE_BACKEND": "firestore",
        "WEIGHT_DOCUMENT_FORENSICS": "0.35",
        "WEIGHT_BIOMETRIC_LIVENESS": "0.30",
        "WEIGHT_METADATA_INTEGRITY": "0.15",
        "WEIGHT_CONTEXTUAL_BEHAVIOR": "0.20",
        "PORT": "8080",
    }
    base_env.update(env_overrides)
    for k, v in base_env.items():
        monkeypatch.setenv(k, v)

    with pytest.raises(Exception) as exc_info:
        Settings()

    line = format_startup_error(exc_info.value)
    assert "\n" not in line
    assert expected_var in line

    for bad_val in env_overrides.values():
        if bad_val and bad_val not in ("json", "1.5", "0.50"):
            assert bad_val not in line


def test_parse_bind_port_valid_and_invalid(monkeypatch):
    monkeypatch.delenv("PORT", raising=False)
    assert _parse_bind_port(8080) == 8080

    monkeypatch.setenv("PORT", "10000")
    assert _parse_bind_port(8080) == 10000

    monkeypatch.setenv("PORT", "secret-port-value")
    with pytest.raises(ValueError) as exc_info:
        _parse_bind_port(8080)
    assert "PORT" in str(exc_info.value)
    assert "secret-port-value" not in str(exc_info.value)

    monkeypatch.setenv("PORT", "99999")
    with pytest.raises(ValueError, match="PORT"):
        _parse_bind_port(8080)


def test_firestore_without_service_account_starts_read_only_and_reports_in_ready(monkeypatch, caplog):
    monkeypatch.setenv("STORAGE_BACKEND", "firestore")
    monkeypatch.delenv("FIREBASE_SERVICE_ACCOUNT_JSON", raising=False)
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)
    monkeypatch.delenv("K_SERVICE", raising=False)
    monkeypatch.setattr(settings, "STORAGE_BACKEND", "firestore")

    repo = FirestoreStorageRepository()
    assert repo.read_only is True

    with caplog.at_level(logging.WARNING, logger="trustx.storage"):
        assert repo.load_list("cases") == []
        assert repo.load_mapping("users") == {}
        assert repo.get_item("cases", "CASE-1") is None
        assert repo.load_audit_chain() == []
        health = repo.health_check()

    assert health["status"] == "read_only"
    assert health["read_only"] is True
    assert health["healthy"] is False
    assert health["writable"] is False
    assert "FIREBASE_SERVICE_ACCOUNT_JSON" in health["reason"]

    # Exactly one clear warning logged
    ro_warnings = [r for r in caplog.records if "read-only mode" in r.getMessage()]
    assert len(ro_warnings) == 1

    # Writes are blocked explicitly rather than silently dropped
    with pytest.raises(ReadOnlyStorageError, match="FIREBASE_SERVICE_ACCOUNT_JSON"):
        repo.upsert_item("cases", "CASE-1", {"case_id": "CASE-1"})
    with pytest.raises(ReadOnlyStorageError, match="FIREBASE_SERVICE_ACCOUNT_JSON"):
        repo.append_audit_block({"index": 0})

    # AuditChain stays safe and does not attempt a genesis write
    ac = AuditChain(repository=repo)
    verify = ac.verify_ledger_integrity()
    assert verify["is_valid"] is False
    assert "read-only" in verify["message"].lower()

    # Ensure routers/stores are imported before monkeypatching get_storage_backend
    from main import _ensure_app_initialized

    _ensure_app_initialized()

    # /api/health/ready reports read-only mode clearly without crashing
    monkeypatch.setattr("app.core.storage.get_storage_backend", lambda: repo)
    monkeypatch.setattr("app.engines.audit_chain.audit_chain._repo", lambda: repo)

    client = TestClient(app)
    res = client.get("/api/health/ready")
    assert res.status_code == 200
    body = res.json()
    assert body["ready"] is False
    assert body["read_only"] is True
    assert body["mode"] == "read_only"
    assert body["status"] == "read_only"
    assert body["storage"]["read_only"] is True

    # Config validation warns instead of raising
    cfg = Settings(
        APP_ENV="production",
        SECRET_KEY=VALID_SECRET_A,
        HASH_SALT=VALID_SECRET_B,
        STORAGE_BACKEND="firestore",
    )
    validation = cfg.validate_startup_config(raise_on_error=True)
    assert validation["read_only"] is True
    assert any("FIREBASE_SERVICE_ACCOUNT_JSON" in w and "read-only" in w for w in validation["warnings"])


def test_health_live_works_in_fresh_process_without_heavy_imports_or_secrets():
    """Fresh Python process with APP_ENV=production and NO secrets can still import main & answer /api/health/live."""
    script = (
        "import sys\n"
        "from fastapi.testclient import TestClient\n"
        "from main import app\n"
        "r = TestClient(app).get('/api/health/live')\n"
        "assert r.status_code == 200 and r.json() == {'status': 'ok'}, r.text\n"
        "h = TestClient(app).head('/api/health/live')\n"
        "assert h.status_code == 200\n"
        "heavy = [m for m in ('app.core.config', 'app.engines.audit_chain', 'app.core.user_store', 'cv2', 'google.genai', 'PIL') if m in sys.modules]\n"
        "assert not heavy, f'Unexpected heavy imports before /api/health/live: {heavy}'\n"
        "print('OK')\n"
    )
    env = {
        "PATH": os.environ.get("PATH", ""),
        "APP_ENV": "production",
    }
    proc = subprocess.run(
        [sys.executable, "-c", script],
        cwd=str(REPO_ROOT),
        env=env,
        capture_output=True,
        text=True,
        timeout=30,
    )
    assert proc.returncode == 0, f"stdout={proc.stdout}\nstderr={proc.stderr}"
    assert "OK" in proc.stdout
