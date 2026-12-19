"""
Phase 7 Cloud Run Statelessness, Health Probes & Deployment Config Smoke Tests:
- Two simulated instances sharing Firestore state (rate limit/lockout, token revocation,
  file ownership, media job status)
- Synchronous in-request video processing in stateless mode (zero post-response threads)
- /api/health/live instant probe (exempt from App Check) and /api/health/ready
- Dockerfile, .dockerignore, cloudrun/service.yaml, firebase.json, and same-origin API config
"""

import json
from pathlib import Path
from fastapi.testclient import TestClient

from main import app
from app.core.config import settings
from app.core.file_security import FileOwnerRegistry
from app.core.media_store import MediaStore
from app.core.rate_limiter import FirestoreRateLimiterBackend
from app.core.storage import FirestoreStorageRepository
from app.core.user_store import TokenRevocationStore
from app.services.media_upload_service import media_upload_service

REPO_ROOT = Path(__file__).resolve().parent.parent
client = TestClient(app)


class _Snap:
    def __init__(self, doc_id: str, data):
        self.id = doc_id
        self._data = data
        self.exists = data is not None

    def to_dict(self):
        return dict(self._data) if isinstance(self._data, dict) else self._data


class _DocRef:
    def __init__(self, store: dict, doc_id: str):
        self._store = store
        self._doc_id = doc_id

    def get(self):
        return _Snap(self._doc_id, self._store.get(self._doc_id))

    def set(self, data: dict):
        self._store[self._doc_id] = dict(data)

    def delete(self):
        self._store.pop(self._doc_id, None)


class _Collection:
    def __init__(self, store: dict):
        self._store = store

    def document(self, doc_id: str):
        return _DocRef(self._store, doc_id)

    def stream(self):
        return [_Snap(k, v) for k, v in list(self._store.items())]


class _SharedFirestoreClient:
    def __init__(self):
        self._collections = {}

    def collection(self, name: str):
        return _Collection(self._collections.setdefault(name, {}))


def test_two_instances_share_lockout_revocation_ownership_and_job_state(monkeypatch, tmp_path):
    shared_fs = _SharedFirestoreClient()

    # Two independent repository instances (simulating two Cloud Run containers)
    repo_a = FirestoreStorageRepository(client=shared_fs, collection_prefix="cr_")
    repo_b = FirestoreStorageRepository(client=shared_fs, collection_prefix="cr_")

    # 1. Rate limiter & progressive lockout shared across Instance A -> Instance B
    rl_a = FirestoreRateLimiterBackend(max_attempts=3, window_seconds=300, lockout_seconds=900, namespace="login", repository=repo_a)
    rl_b = FirestoreRateLimiterBackend(max_attempts=3, window_seconds=300, lockout_seconds=900, namespace="login", repository=repo_b)

    key = "198.51.100.10:officer@trustx.ai"
    assert rl_a.record_failure(key) == (False, 0)
    assert rl_a.record_failure(key) == (False, 0)
    locked, retry_after = rl_a.record_failure(key)
    assert locked is True and retry_after > 0

    # Instance B sees the exact same lockout immediately
    locked_b, retry_b = rl_b.is_locked(key)
    assert locked_b is True and retry_b > 0

    # 2. JWT JTI revocation shared across Instance A -> Instance B
    rev_a = TokenRevocationStore(repository=repo_a)
    rev_b = TokenRevocationStore(repository=repo_b)
    rev_a.revoke("jti-shared-123")
    assert rev_b.is_revoked("jti-shared-123") is True

    # 3. File owner registry shared across Instance A -> Instance B
    owners_a = FileOwnerRegistry(repository=repo_a)
    owners_b = FileOwnerRegistry(repository=repo_b)
    owners_a.register("doc_token_xyz.jpg", "USR-APP-77")
    assert owners_b.get_owner("doc_token_xyz.jpg") == "USR-APP-77"

    # 4. Media jobs persisted in Firestore & completed synchronously in stateless mode
    monkeypatch.setattr("app.core.media_store.get_storage_backend", lambda: repo_a)
    store_a = MediaStore()
    store_a.save_job({"job_id": "JOB-CR-1", "status": "COMPLETED", "progress_percent": 100, "report_id": "REP-1"})

    monkeypatch.setattr("app.core.media_store.get_storage_backend", lambda: repo_b)
    store_b = MediaStore()
    job_b = store_b.get_job("JOB-CR-1")
    assert job_b is not None and job_b["status"] == "COMPLETED"


def test_stateless_video_job_runs_synchronously_without_background_thread(monkeypatch, tmp_path):
    monkeypatch.setenv("SYNC_VIDEO_JOBS", "true")
    monkeypatch.setattr(media_upload_service, "upload_dir", tmp_path)

    # Stub validation and worker so test focuses on stateless synchronous execution
    monkeypatch.setattr(
        "app.services.media_validation_service.media_validation_service.inspect_file_signature",
        lambda b, fn: (True, "video", "video/mp4", "MP4 Video"),
    )
    monkeypatch.setattr(
        "app.services.media_validation_service.media_validation_service.validate_video_content",
        lambda p, sz: (True, {"duration_sec": 1.0}, None),
    )

    spawned_threads = []
    monkeypatch.setattr(
        "app.services.media_upload_service.threading.Thread",
        lambda *a, **kw: spawned_threads.append((a, kw)),
    )

    def _fake_worker(job_id, save_path, *_args):
        from app.core.media_store import media_store
        media_store.save_job({
            "job_id": job_id,
            "status": "COMPLETED",
            "progress_percent": 100,
            "current_step": "Done",
            "error_message": None,
            "report_id": "REP-SYNC-1",
            "owner_uid": "USR-1",
            "created_at": "2026-01-01T00:00:00Z",
            "updated_at": "2026-01-01T00:00:01Z",
        })

    monkeypatch.setattr(media_upload_service, "_run_video_worker", _fake_worker)

    job = media_upload_service.start_video_job(
        file_bytes=b"\x00\x00\x00\x18ftypmp42",
        filename="clip.mp4",
        owner_uid="USR-1",
    )
    assert spawned_threads == []
    assert job.status.value == "COMPLETED"
    assert job.report_id == "REP-SYNC-1"


def test_health_live_and_ready_endpoints(monkeypatch):
    # /api/health/live must succeed for GET & HEAD even if App Check enforcement is enabled
    monkeypatch.setattr(settings, "FIREBASE_APP_CHECK_ENFORCE", True)
    live = client.get("/api/health/live")
    assert live.status_code == 200
    assert live.json() == {"status": "ok"}
    live_head = client.head("/api/health/live")
    assert live_head.status_code == 200
    assert live_head.content == b""

    monkeypatch.setattr(settings, "FIREBASE_APP_CHECK_ENFORCE", False)
    ready = client.get("/api/health/ready")
    assert ready.status_code == 200
    assert ready.json()["ready"] is True


def test_cloudrun_dockerfile_hosting_rewrites_and_cost_doc_smoke():
    dockerfile = (REPO_ROOT / "Dockerfile").read_text(encoding="utf-8")
    assert "FROM python:3.12-slim AS builder" in dockerfile
    assert "FROM python:3.12-slim AS runtime" in dockerfile
    assert "USER appuser" in dockerfile
    assert "--workers 1" in dockerfile
    assert "${PORT:-8080}" in dockerfile

    dockerignore = (REPO_ROOT / ".dockerignore").read_text(encoding="utf-8")
    for pattern in (".env", "frontend/", "*.apk", "*.zip", "data/*.json"):
        assert pattern in dockerignore

    service_yaml = (REPO_ROOT / "cloudrun" / "service.yaml").read_text(encoding="utf-8")
    for expected in (
        "asia-south1",
        "memory: 2Gi",
        'cpu: "1000m"',
        "containerConcurrency: 8",
        "timeoutSeconds: 300",
        'autoscaling.knative.dev/minScale: "0"',
        'autoscaling.knative.dev/maxScale: "3"',
        'run.googleapis.com/cpu-throttling: "true"',
        "/api/health/live",
        "trustx-secret-key",
        "trustx-hash-salt",
        "trustx-gemini-api-key",
        "STORAGE_BACKEND",
        "RATE_LIMIT_BACKEND",
    ):
        assert expected in service_yaml

    fb = json.loads((REPO_ROOT / "firebase.json").read_text(encoding="utf-8"))
    redirects = fb["hosting"]["redirects"]
    assert redirects == [
        {
            "source": "/share/verify/:token",
            "destination": "https://trustx-ai-api.onrender.com/share/verify/:token",
            "type": 302,
        }
    ]
    assert fb["hosting"]["rewrites"] == [{"source": "**", "destination": "/index.html"}]

    api_ts = (REPO_ROOT / "frontend" / "src" / "api.ts").read_text(encoding="utf-8")
    assert "https://trustx-ai-api.onrender.com/api" in api_ts
    assert (REPO_ROOT / "docs" / "COST.md").is_file()
    assert (REPO_ROOT / ".github" / "workflows" / "deploy-cloudrun.yml").is_file()
    assert "plan: free" in (REPO_ROOT / "render.yaml").read_text(encoding="utf-8")
