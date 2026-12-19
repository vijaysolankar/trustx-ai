"""
Tests for UptimeRobot keep-alive /api/health/live endpoint:
- 200 without auth or App Check token
- Works for both GET and HEAD (with {"status": "ok"} on GET and empty body on HEAD)
- Responds in under 100 ms with zero DB, Gemini, OCR, or storage calls
- Exempt from rate limiting and uvicorn.access request logging noise
- Deep /api/health/ready and legacy /api/health routes continue working
"""

import logging
import time
from pathlib import Path
from fastapi.testclient import TestClient

from main import app, HealthLiveAccessFilter
from app.core.config import settings

REPO_ROOT = Path(__file__).resolve().parent.parent
client = TestClient(app)


def test_health_live_get_and_head_without_tokens(monkeypatch):
    monkeypatch.setattr(settings, "FIREBASE_APP_CHECK_ENFORCE", True)

    for path in ("/api/health/live", "/api/health/live/"):
        get_res = client.get(path)
        assert get_res.status_code == 200
        assert get_res.json() == {"status": "ok"}

        head_res = client.head(path)
        assert head_res.status_code == 200
        assert head_res.content == b""


def test_health_live_under_100ms_and_zero_backend_dependencies(monkeypatch):
    def _fail(*_args, **_kwargs):
        raise AssertionError("Deep dependency must not be called by /api/health/live")

    monkeypatch.setattr("app.core.storage.get_storage_backend", _fail)
    monkeypatch.setattr("app.engines.audit_chain.audit_chain.load_chain", _fail)
    monkeypatch.setattr("app.core.case_store.case_store.list_cases", _fail)
    monkeypatch.setattr("app.core.document_store.document_store.list_documents", _fail)
    monkeypatch.setattr("app.services.gemini_ai_service.gemini_ai_service.get_status", _fail)
    monkeypatch.setattr("app.services.ocr_pipeline_service.ocr_pipeline_service.get_status", _fail)

    # Warm up router/TestClient, then assert both GET and HEAD respond < 100 ms
    assert client.get("/api/health/live").status_code == 200
    assert client.head("/api/health/live").status_code == 200

    t0 = time.perf_counter()
    get_res = client.get("/api/health/live")
    get_ms = (time.perf_counter() - t0) * 1000.0
    assert get_res.status_code == 200
    assert get_res.json() == {"status": "ok"}
    assert get_ms < 100.0, f"GET /api/health/live took {get_ms:.2f}ms"

    t1 = time.perf_counter()
    head_res = client.head("/api/health/live")
    head_ms = (time.perf_counter() - t1) * 1000.0
    assert head_res.status_code == 200
    assert head_ms < 100.0, f"HEAD /api/health/live took {head_ms:.2f}ms"


def test_health_live_exempt_from_rate_limit_and_access_log_noise():
    # Rapid burst of GET + HEAD requests must never trigger 429 rate limiting
    for _ in range(30):
        assert client.get("/api/health/live").status_code == 200
        assert client.head("/api/health/live").status_code == 200

    # Access log filter suppresses /api/health/live while keeping other endpoints
    access_logger = logging.getLogger("uvicorn.access")
    filters = [f for f in access_logger.filters if isinstance(f, HealthLiveAccessFilter)]
    assert filters, "HealthLiveAccessFilter must be installed on uvicorn.access"
    f = filters[0]

    live_get = logging.LogRecord("uvicorn.access", logging.INFO, "", 0, '%s - "%s %s HTTP/%s" %d', ("127.0.0.1", "GET", "/api/health/live", "1.1", 200), None)
    live_head = logging.LogRecord("uvicorn.access", logging.INFO, "", 0, '%s - "%s %s HTTP/%s" %d', ("127.0.0.1", "HEAD", "/api/health/live/", "1.1", 200), None)
    ready_get = logging.LogRecord("uvicorn.access", logging.INFO, "", 0, '%s - "%s %s HTTP/%s" %d', ("127.0.0.1", "GET", "/api/health/ready", "1.1", 200), None)
    legacy_get = logging.LogRecord("uvicorn.access", logging.INFO, "", 0, '%s - "%s %s HTTP/%s" %d', ("127.0.0.1", "GET", "/api/health", "1.1", 200), None)

    assert f.filter(live_get) is False
    assert f.filter(live_head) is False
    assert f.filter(ready_get) is True
    assert f.filter(legacy_get) is True


def test_health_ready_and_legacy_health_and_render_yaml():
    ready_res = client.get("/api/health/ready")
    assert ready_res.status_code == 200
    ready = ready_res.json()
    assert ready["ready"] is True
    assert "storage" in ready and "gemini" in ready and "ocr" in ready and "audit_chain" in ready

    legacy_res = client.get("/api/health")
    assert legacy_res.status_code == 200
    assert legacy_res.json()["status"] == "healthy"

    render_yaml = (REPO_ROOT / "render.yaml").read_text(encoding="utf-8")
    assert "healthCheckPath: /api/health/live" in render_yaml
