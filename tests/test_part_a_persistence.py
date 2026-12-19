"""
Part A Persistence, Role-Based Ownership, Salt Stability, Migration & Backup Tests:
- Data & uploaded blobs survive simulated app restart when backed by Firestore + Firebase Storage
- Production fail-fast rejects STORAGE_BACKEND=json
- Immutable owner_uid; applicants see only own records while officers/admins see by role
- Salt stability: rotating HASH_SALT with HASH_SALT_PREVIOUS preserves audit chain & doc hash lookup
- Dry-run-first migration script (scripts/migrate_json_to_firestore.py) & backup script (scripts/export_backup.py)
"""

import json
from pathlib import Path
import time

import pytest
from fastapi import HTTPException

from app.api.routes.shared import enforce_record_owner, firebase_scoped_uid
from app.core.blob_storage import FirebaseBlobStorage
from app.core.case_store import CaseStore
from app.core.config import Settings, settings
from app.core.document_store import DocumentStore
from app.core.media_store import MediaStore
from app.core.security import salted_hash_with_version
from app.core.storage import FirestoreStorageRepository
from app.core.verification_store import VerificationStore
from app.engines.audit_chain import AuditChain
from app.models.schemas import (
    BiometricResult,
    CaseRecord,
    ContextualRiskResult,
    DigitalTrustAssessment,
    DocumentForensicsResult,
    ReviewAction,
    RiskTier,
    XAIRadarScores,
)
from scripts.export_backup import export_all_collections
from scripts.migrate_json_to_firestore import run_migration

VALID_SECRET_A = "x9K2mP8qR4vT7wY1zB5nC3jF6hL0dG4s"
VALID_SECRET_B = "a7D3fG9hJ2kL5mN8pQ1rS4tV7wX0yZ3c"
VALID_SECRET_C = "m4N8pQ2rS6tV0wX3yZ7aB1cD5eF9gH2j"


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


class _SharedBlobClient:
    def __init__(self):
        self.objects = {}

    def upload_object(self, object_path: str, data: bytes, content_type: str, metadata=None):
        self.objects[object_path] = (bytes(data), content_type, metadata or {})

    def download_object(self, object_path: str):
        item = self.objects.get(object_path)
        if not item:
            return None
        return item[0], item[1]

    def delete_object(self, object_path: str) -> bool:
        return self.objects.pop(object_path, None) is not None

    def object_exists(self, object_path: str) -> bool:
        return object_path in self.objects


def _sample_case(case_id: str, owner_uid: str) -> CaseRecord:
    now_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
    return CaseRecord(
        case_id=case_id,
        dt_id="DT-PARTA-0001",
        created_at=now_iso,
        applicant_name="Asha Verma",
        credential_type="National ID",
        status=ReviewAction.PENDING,
        owner_uid=owner_uid,
        document_image_url="/api/files/uploads/doc_survive.jpg",
        selfie_image_url="/api/files/uploads/selfie_survive.jpg",
        assessment=DigitalTrustAssessment(
            case_id=case_id,
            timestamp=now_iso,
            digital_trust_score=89.4,
            risk_tier=RiskTier.LOW_RISK_FAST_TRACK,
            confidence_interval={"lower": 85.0, "upper": 93.8, "margin": 4.4},
            recommended_action="Officer Review",
            human_review_required=True,
            natural_language_explanation="Consistent signals.",
            waterfall_breakdown=[],
            radar_scores=XAIRadarScores(
                document_authenticity=92.0,
                facial_consistency=91.0,
                liveness_integrity=93.0,
                metadata_validity=90.0,
                contextual_trust=94.0,
            ),
            document_forensics=DocumentForensicsResult(
                tamper_risk_score=8.0,
                ela_anomaly_detected=False,
                ela_max_divergence=3.1,
                noise_inconsistency_score=4.5,
                metadata_risk_score=5.0,
                compression_resave_detected=False,
                text_boundary_anomaly=False,
                findings=["Clean document"],
                confidence_score=95.0,
            ),
            biometric_verification=BiometricResult(
                biometric_match_confidence=92.0,
                liveness_risk_score=6.0,
                passive_liveness_verdict="LIVE",
                frequency_spectrum_anomaly=4.0,
                specular_glare_score=2.0,
                facial_boundary_blur_score=3.0,
                cosine_similarity=0.92,
                findings=["Live capture"],
                confidence_score=94.0,
            ),
            contextual_risk=ContextualRiskResult(
                context_risk_score=5.0,
                ip_risk_score=4.0,
                device_integrity_score=96.0,
                keystroke_anomaly_detected=False,
                paste_anomaly_detected=False,
                submission_speed_risk=2.0,
                synthetic_identity_flag=False,
                findings=["Normal session"],
            ),
            audit_hash="abc123",
        ),
    )


def test_production_rejects_json_storage_backend(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("SECRET_KEY", VALID_SECRET_A)
    monkeypatch.setenv("HASH_SALT", VALID_SECRET_B)
    monkeypatch.setenv("STORAGE_BACKEND", "json")
    with pytest.raises(ValueError, match="STORAGE_BACKEND must be 'firestore'"):
        Settings()

    monkeypatch.delenv("STORAGE_BACKEND", raising=False)
    cfg = Settings()
    assert cfg.STORAGE_BACKEND == "firestore"
    assert cfg.BLOB_STORAGE_BACKEND == "firebase_storage"


def test_data_and_uploads_survive_app_restart(monkeypatch):
    shared_fs = _SharedFirestoreClient()
    shared_blob = _SharedBlobClient()

    # Boot 1: write case, document, media report, audit block, and uploaded file
    repo_1 = FirestoreStorageRepository(client=shared_fs, collection_prefix="restart_")
    blob_1 = FirebaseBlobStorage(bucket_name="trustx-test-bucket", client=shared_blob)
    monkeypatch.setattr("app.core.case_store.get_storage_backend", lambda: repo_1)
    monkeypatch.setattr("app.core.document_store.get_storage_backend", lambda: repo_1)
    monkeypatch.setattr("app.core.media_store.get_storage_backend", lambda: repo_1)

    cs_1 = CaseStore()
    ds_1 = DocumentStore()
    ms_1 = MediaStore()
    ac_1 = AuditChain(repository=repo_1)

    cs_1.save_case(_sample_case("CASE-RESTART-1", owner_uid="fb-user-123"))
    ds_1.save_report({"document_id": "DOC-RESTART-1", "owner_uid": "fb-user-123", "analyzed_at": "2026-12-19T00:00:00Z"})
    ms_1.save_report({"report_id": "REP-RESTART-1", "owner_uid": "fb-user-123", "created_at": "2026-12-19T00:00:00Z"})
    ac_1.record_event("RESTART_CHECK", "CASE-RESTART-1", {"ok": True}, {"stage": "boot1"})
    blob_1.save_bytes("uploads", "doc_survive.jpg", b"\xff\xd8\xff\xe0survive", content_type="image/jpeg", owner_uid="fb-user-123")

    # Simulate container wipe / restart with brand new store & blob client instances
    repo_2 = FirestoreStorageRepository(client=shared_fs, collection_prefix="restart_")
    blob_2 = FirebaseBlobStorage(bucket_name="trustx-test-bucket", client=shared_blob)
    monkeypatch.setattr("app.core.case_store.get_storage_backend", lambda: repo_2)
    monkeypatch.setattr("app.core.document_store.get_storage_backend", lambda: repo_2)
    monkeypatch.setattr("app.core.media_store.get_storage_backend", lambda: repo_2)

    cs_2 = CaseStore()
    ds_2 = DocumentStore()
    ms_2 = MediaStore()
    ac_2 = AuditChain(repository=repo_2)

    loaded_case = cs_2.get_case("CASE-RESTART-1")
    assert loaded_case is not None
    assert loaded_case.owner_uid == "fb-user-123"
    assert ds_2.get_report("DOC-RESTART-1")["owner_uid"] == "fb-user-123"
    assert ms_2.get_report("REP-RESTART-1")["owner_uid"] == "fb-user-123"
    assert ac_2.verify_ledger_integrity()["is_valid"] is True
    assert ac_2.verify_ledger_integrity()["total_blocks"] >= 2

    loaded_bytes = blob_2.read_bytes("uploads", "doc_survive.jpg")
    assert loaded_bytes is not None
    assert loaded_bytes[0] == b"\xff\xd8\xff\xe0survive"

    # Immutable owner_uid cannot be overwritten on subsequent save
    cs_2.save_case(_sample_case("CASE-RESTART-1", owner_uid="attacker-uid"))
    assert cs_2.get_case("CASE-RESTART-1").owner_uid == "fb-user-123"


def test_role_based_vs_owner_visibility():
    applicant = {"id": "app-1", "firebase_uid": "app-1", "role": "Applicant", "auth_provider": "firebase"}
    officer = {"id": "off-1", "firebase_uid": "off-1", "role": "Senior Trust Officer", "auth_provider": "firebase"}
    admin = {"id": "adm-1", "firebase_uid": "adm-1", "role": "System Administrator", "auth_provider": "firebase"}

    assert firebase_scoped_uid(applicant) == "app-1"
    assert firebase_scoped_uid(officer) is None
    assert firebase_scoped_uid(admin) is None

    # Officer and Admin can view any record by role
    enforce_record_owner(None, officer)
    enforce_record_owner("app-1", admin)

    # Applicant can view own record, blocked on others or unowned
    enforce_record_owner("app-1", applicant)
    with pytest.raises(HTTPException) as exc:
        enforce_record_owner("app-2", applicant)
    assert exc.value.status_code == 403
    with pytest.raises(HTTPException) as exc2:
        enforce_record_owner(None, applicant)
    assert exc2.value.status_code == 403


def test_salt_rotation_preserves_audit_chain_and_doc_hash_lookup(monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "HASH_SALT", VALID_SECRET_B)
    monkeypatch.setattr(settings, "HASH_SALT_VERSION", "v1")
    monkeypatch.setattr(settings, "HASH_SALT_PREVIOUS", [])

    chain = AuditChain(log_path=tmp_path / "audit.json")
    chain.record_event("PRE_ROTATION", "CASE-SALT-1", {"x": 1}, {})
    doc_hash, ver = salted_hash_with_version("ID-99887766")
    assert ver == "v1"

    # Rotate salt while keeping previous salt in HASH_SALT_PREVIOUS
    monkeypatch.setattr(settings, "HASH_SALT", VALID_SECRET_C)
    monkeypatch.setattr(settings, "HASH_SALT_VERSION", "v2")
    monkeypatch.setattr(settings, "HASH_SALT_PREVIOUS", [VALID_SECRET_B])

    chain.record_event("POST_ROTATION", "CASE-SALT-2", {"x": 2}, {})
    verify_res = chain.verify_ledger_integrity()
    assert verify_res["is_valid"] is True
    assert VerificationStore.match_document_number("ID-99887766", {"document_number_hash": doc_hash}) is True


def test_secret_key_rotation_preserves_jwt_validation(monkeypatch):
    from app.core.user_store import user_store

    monkeypatch.setattr(settings, "SECRET_KEY", VALID_SECRET_A)
    monkeypatch.setattr(settings, "SECRET_KEY_PREVIOUS", [])
    tok = user_store.create_access_token("USR-ROT-1", "rot@example.org", "Applicant")

    # Rotate SECRET_KEY while keeping VALID_SECRET_A in SECRET_KEY_PREVIOUS
    monkeypatch.setattr(settings, "SECRET_KEY", VALID_SECRET_C)
    monkeypatch.setattr(settings, "SECRET_KEY_PREVIOUS", [VALID_SECRET_A])
    decoded = user_store.decode_token(tok, expected_type="access")
    assert decoded is not None
    assert decoded["sub"] == "USR-ROT-1"

    # Without SECRET_KEY_PREVIOUS, the old token is rejected
    monkeypatch.setattr(settings, "SECRET_KEY_PREVIOUS", [])
    assert user_store.decode_token(tok, expected_type="access") is None


def test_migration_dry_run_apply_and_backup_export(tmp_path: Path):
    data_dir = tmp_path / "data"
    (data_dir / "audit").mkdir(parents=True)
    (data_dir / "uploads").mkdir(parents=True)

    (data_dir / "cases.json").write_text(
        json.dumps([
            {"case_id": "CASE-LEGACY-1", "owner_uid": None},
            {"case_id": "CASE-REAL-2", "owner_uid": "real-fb-uid"},
        ]),
        encoding="utf-8",
    )
    (data_dir / "media_reports.json").write_text(
        json.dumps([{"report_id": "REP-1", "owner_uid": "USR-ACHEN-9921"}]),
        encoding="utf-8",
    )
    (data_dir / "users.json").write_text(
        json.dumps([{"id": "USR-1", "email": "u@example.org", "password_hash": "secret-bcrypt"}]),
        encoding="utf-8",
    )
    (data_dir / "file_owners.json").write_text(json.dumps({"doc_1.jpg": ""}), encoding="utf-8")
    (data_dir / "uploads" / "doc_1.jpg").write_bytes(b"\xff\xd8\xff\xe0test")
    (data_dir / "audit" / "audit_chain.json").write_text(
        json.dumps([{"index": 0, "event_type": "GENESIS", "block_hash": "0" * 64}]),
        encoding="utf-8",
    )

    shared_fs = _SharedFirestoreClient()
    shared_blob = _SharedBlobClient()
    repo = FirestoreStorageRepository(client=shared_fs, collection_prefix="mig_")
    blob = FirebaseBlobStorage(bucket_name="mig-bucket", client=shared_blob)

    # 1. Dry-run writes nothing
    dry = run_migration(
        data_dir=data_dir,
        default_owner_uid="uid-officer-main",
        owner_map={},
        apply=False,
        migrate_files=True,
        firestore_repo=repo,
        blob_storage=blob,
    )
    assert dry["mode"] == "DRY_RUN"
    assert dry["collections"]["cases"]["owners_remapped"] == 1
    assert dry["collections"]["media_reports"]["owners_remapped"] == 1
    assert dry["files_queued"] == 1
    assert repo.load_list("cases") == []
    assert shared_blob.objects == {}

    # 2. Apply writes collections, remaps legacy owners, preserves real owner, uploads files
    applied = run_migration(
        data_dir=data_dir,
        default_owner_uid="uid-officer-main",
        owner_map={},
        apply=True,
        migrate_files=True,
        firestore_repo=repo,
        blob_storage=blob,
    )
    assert applied["mode"] == "APPLY"
    migrated_cases = {c["case_id"]: c for c in repo.load_list("cases")}
    assert migrated_cases["CASE-LEGACY-1"]["owner_uid"] == "uid-officer-main"
    assert migrated_cases["CASE-REAL-2"]["owner_uid"] == "real-fb-uid"
    assert repo.load_list("media_reports")[0]["owner_uid"] == "uid-officer-main"
    assert len(repo.load_audit_chain()) == 1
    assert "private_uploads/uploads/doc_1.jpg" in shared_blob.objects

    # 3. Backup export dumps all collections and redacts password_hash by default
    backup = export_all_collections(repo=repo)
    assert backup["counts"]["cases"] == 2
    assert backup["counts"]["audit_chain"] == 1
    assert "password_hash" not in backup["collections"]["users"][0]
