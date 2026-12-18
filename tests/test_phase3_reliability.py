"""Phase 3 reliability, persistence, concurrency, readiness, and dependency tests."""

from pathlib import Path
from types import SimpleNamespace
import threading

from fastapi.testclient import TestClient
import pytest

from main import app
from app.core.calibration import calibration_config
from app.core.config import settings
from app.core.storage import FirestoreStorageRepository, atomic_read_json, atomic_write_json
from app.engines.audit_chain import AuditChain
from app.engines.fusion_engine import trust_fusion_engine
from app.models.schemas import BiometricResult, ContextualRiskResult, DocumentForensicsResult
from app.services.gemini_ai_service import GeminiAIService

client = TestClient(app)


class _InMemorySnap:
    def __init__(self, doc_id: str, data):
        self.id = doc_id
        self._data = data
        self.exists = data is not None

    def to_dict(self):
        return dict(self._data) if isinstance(self._data, dict) else self._data


class _InMemoryDocRef:
    def __init__(self, store: dict, doc_id: str):
        self._store = store
        self._doc_id = doc_id

    def get(self):
        return _InMemorySnap(self._doc_id, self._store.get(self._doc_id))

    def set(self, data: dict):
        self._store[self._doc_id] = dict(data)

    def delete(self):
        self._store.pop(self._doc_id, None)


class _InMemoryCollection:
    def __init__(self, store: dict):
        self._store = store

    def document(self, doc_id: str):
        return _InMemoryDocRef(self._store, doc_id)

    def stream(self):
        return [_InMemorySnap(k, v) for k, v in list(self._store.items())]


class _InMemoryFirestoreClient:
    def __init__(self):
        self._collections = {}

    def collection(self, name: str):
        return _InMemoryCollection(self._collections.setdefault(name, {}))


def test_atomic_json_write_and_concurrent_reads(tmp_path: Path):
    target = tmp_path / "records.json"
    atomic_write_json(target, [{"id": "initial", "val": 1}])
    assert atomic_read_json(target, []) == [{"id": "initial", "val": 1}]

    errors = []

    def writer(worker_id: int):
        try:
            for i in range(10):
                atomic_write_json(target, [{"worker": worker_id, "step": i}])
        except Exception as exc:
            errors.append(exc)

    def reader():
        try:
            for _ in range(20):
                data = atomic_read_json(target, [])
                assert isinstance(data, list)
        except Exception as exc:
            errors.append(exc)

    threads = [
        threading.Thread(target=writer, args=(1,)),
        threading.Thread(target=writer, args=(2,)),
        threading.Thread(target=reader),
    ]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    assert not errors
    # Ensure no orphaned temporary files remain after atomic os.replace
    leftovers = [p.name for p in tmp_path.iterdir() if ".tmp" in p.name]
    assert leftovers == []


def test_firestore_repository_and_audit_chain_tamper_detection():
    fake_client = _InMemoryFirestoreClient()
    repo = FirestoreStorageRepository(client=fake_client, collection_prefix="test_")

    assert repo.health_check()["healthy"] is True

    # CRUD round-trip
    repo.save_list("cases", [{"case_id": "CASE-01", "status": "PENDING"}])
    assert repo.load_list("cases") == [{"case_id": "CASE-01", "status": "PENDING"}]

    # Append-only audit chain backed by Firestore repository
    chain = AuditChain(repository=repo)
    chain.record_event("UNIT_TEST_EVENT", "CASE-01", {"step": 1}, {"note": "clean"})
    chain.record_event("UNIT_TEST_EVENT_2", "CASE-01", {"step": 2}, {"note": "clean-2"})

    valid_res = chain.verify_ledger_integrity()
    assert valid_res["is_valid"] is True
    assert valid_res["total_blocks"] >= 3  # genesis + 2 events

    # Append-only enforcement blocks overwriting existing block index
    with pytest.raises(ValueError, match="append-only violation"):
        repo.append_audit_block({"index": 1, "tampered": True})

    # Tamper directly with block payload in underlying Firestore store -> verify detects corruption
    col = fake_client.collection("test_audit_chain")._store
    col["000000000001"]["payload_hash"] = "0" * 64
    tampered_res = chain.verify_ledger_integrity()
    assert tampered_res["is_valid"] is False
    assert "tampering" in tampered_res["message"].lower()


def test_calibration_config_does_not_mutate_global_settings():
    original_global_doc_weight = settings.WEIGHT_DOCUMENT_FORENSICS
    original_snapshot = calibration_config.snapshot()
    try:
        updated = calibration_config.update(
            weights={
                "document_forensics": 0.40,
                "biometric_liveness": 0.30,
                "metadata_integrity": 0.15,
                "contextual_behavior": 0.15,
            }
        )
        assert updated["weights"]["document_forensics"] == pytest.approx(0.40)
        # Global settings singleton must remain untouched
        assert settings.WEIGHT_DOCUMENT_FORENSICS == original_global_doc_weight

        # Fusion engine reads from lock-protected calibration_config
        doc_res = DocumentForensicsResult(
            tamper_risk_score=10.0,
            ela_anomaly_detected=False,
            ela_max_divergence=2.1,
            noise_inconsistency_score=4.0,
            metadata_risk_score=5.0,
            compression_resave_detected=False,
            text_boundary_anomaly=False,
            confidence_score=95.0,
            findings=[],
        )
        bio_res = BiometricResult(
            biometric_match_confidence=95.0,
            liveness_risk_score=10.0,
            passive_liveness_verdict="Real Live Capture",
            frequency_spectrum_anomaly=5.0,
            specular_glare_score=4.0,
            facial_boundary_blur_score=3.0,
            cosine_similarity=0.95,
            confidence_score=94.0,
            findings=[],
        )
        ctx_res = ContextualRiskResult(
            context_risk_score=10.0,
            ip_risk_score=5.0,
            device_integrity_score=95.0,
            keystroke_anomaly_detected=False,
            paste_anomaly_detected=False,
            submission_speed_risk=5.0,
            synthetic_identity_flag=False,
            findings=[],
        )
        assessment = trust_fusion_engine.fuse_assessments(
            case_id="CASE-CAL",
            timestamp="2026-01-01T00:00:00Z",
            doc_result=doc_res,
            bio_result=bio_res,
            ctx_result=ctx_res,
            audit_hash="abc",
        )
        assert assessment.digital_trust_score >= 0.0
    finally:
        calibration_config.update(
            weights={
                "document_forensics": original_snapshot.weight_document_forensics,
                "biometric_liveness": original_snapshot.weight_biometric_liveness,
                "metadata_integrity": original_snapshot.weight_metadata_integrity,
                "contextual_behavior": original_snapshot.weight_contextual_behavior,
            }
        )


def test_health_ready_reports_storage_gemini_ocr_and_audit_chain():
    res = client.get("/api/health/ready")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ready"
    assert body["ready"] is True
    assert "storage" in body and body["storage"]["healthy"] is True
    assert "gemini" in body and "user_message" in body["gemini"]
    assert "ocr" in body and "available" in body["ocr"]
    assert "audit_chain" in body and body["audit_chain"]["is_valid"] is True


def test_gemini_unavailable_degrades_with_explicit_user_message():
    svc = GeminiAIService()
    svc.is_configured = lambda: False

    status_info = svc.get_status()
    assert status_info["available"] is False
    assert status_info["status"] == "unavailable"
    assert "unavailable" in status_info["user_message"].lower()

    fallback_img = svc.analyze_image(b"fake-bytes", filename="id.jpg", ocr_text="Name: Test User")
    assert fallback_img["gemini_available"] is False
    assert fallback_img["user_message"]
    assert "unavailable" in fallback_img["user_message"].lower()
