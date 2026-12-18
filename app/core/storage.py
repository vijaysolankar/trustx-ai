"""
TrustX AI - Persistence & Repository Abstraction
Supports:
- JsonStorageRepository: atomic file writes (temp file + os.replace) with thread + fcntl file locking
- FirestoreStorageRepository: production-grade Cloud Firestore persistence (via firebase-admin / google-cloud-firestore)
Selected via STORAGE_BACKEND=json|firestore.
"""

from abc import ABC, abstractmethod
from contextlib import contextmanager
import fcntl
import json
import os
from pathlib import Path
import threading
from typing import Any, Dict, List, Optional, Union

from app.core.config import settings

_PROCESS_LOCKS: Dict[str, threading.RLock] = {}
_PROCESS_LOCKS_GUARD = threading.Lock()


def _get_path_lock(path: Path) -> threading.RLock:
    key = str(path.resolve())
    with _PROCESS_LOCKS_GUARD:
        if key not in _PROCESS_LOCKS:
            _PROCESS_LOCKS[key] = threading.RLock()
        return _PROCESS_LOCKS[key]


@contextmanager
def file_lock(path: Path):
    """Acquire both an in-process RLock and an OS-level fcntl advisory lock."""
    os.makedirs(path.parent, exist_ok=True)
    tlock = _get_path_lock(path)
    lock_file_path = path.with_suffix(path.suffix + ".lock")
    with tlock:
        with open(lock_file_path, "a+", encoding="utf-8") as lf:
            fcntl.flock(lf.fileno(), fcntl.LOCK_EX)
            try:
                yield
            finally:
                fcntl.flock(lf.fileno(), fcntl.LOCK_UN)


def atomic_write_json(path: Path, data: Any) -> None:
    """Atomically write JSON via temp file in same directory + fsync + os.replace."""
    os.makedirs(path.parent, exist_ok=True)
    with file_lock(path):
        tmp_path = path.with_name(f".{path.name}.{os.getpid()}.{threading.get_ident()}.tmp")
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_path, path)


def atomic_read_json(path: Path, default: Any) -> Any:
    """Read JSON under file lock, initializing with default if absent."""
    os.makedirs(path.parent, exist_ok=True)
    with file_lock(path):
        if not path.exists():
            atomic_write_json(path, default)
            return json.loads(json.dumps(default))
        try:
            with open(path, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return json.loads(json.dumps(default))


class StorageRepository(ABC):
    """Abstract storage repository for TrustX AI domain collections and audit ledger."""

    backend_name: str = "abstract"

    @abstractmethod
    def load_list(self, collection: str, file_path: Optional[Path] = None) -> List[Dict[str, Any]]:
        """Load all records of a list-backed collection."""

    @abstractmethod
    def save_list(self, collection: str, records: List[Dict[str, Any]], file_path: Optional[Path] = None) -> None:
        """Persist a list-backed collection."""

    @abstractmethod
    def load_mapping(self, collection: str, file_path: Optional[Path] = None) -> Dict[str, Any]:
        """Load a dictionary-backed collection."""

    @abstractmethod
    def save_mapping(self, collection: str, mapping: Dict[str, Any], file_path: Optional[Path] = None) -> None:
        """Persist a dictionary-backed collection."""

    @abstractmethod
    def upsert_item(
        self,
        collection: str,
        doc_id: str,
        payload: Dict[str, Any],
        id_field: str = "id",
        file_path: Optional[Path] = None,
    ) -> None:
        """Insert or update a single item by document ID."""

    @abstractmethod
    def delete_item(
        self,
        collection: str,
        doc_id: str,
        id_field: str = "id",
        file_path: Optional[Path] = None,
    ) -> bool:
        """Delete a single item by document ID."""

    @abstractmethod
    def load_audit_chain(self, file_path: Optional[Path] = None) -> List[Dict[str, Any]]:
        """Load ordered audit ledger blocks."""

    @abstractmethod
    def append_audit_block(self, block: Dict[str, Any], file_path: Optional[Path] = None) -> None:
        """Append a single immutable audit block."""

    @abstractmethod
    def health_check(self) -> Dict[str, Any]:
        """Return storage readiness details."""


class JsonStorageRepository(StorageRepository):
    """Local atomic JSON-file repository for development, demo, and unit tests."""

    backend_name = "json"

    def _default_path(self, collection: str) -> Path:
        return settings.DATA_DIR / f"{collection}.json"

    def load_list(self, collection: str, file_path: Optional[Path] = None) -> List[Dict[str, Any]]:
        path = file_path or self._default_path(collection)
        data = atomic_read_json(path, [])
        return data if isinstance(data, list) else []

    def save_list(self, collection: str, records: List[Dict[str, Any]], file_path: Optional[Path] = None) -> None:
        path = file_path or self._default_path(collection)
        atomic_write_json(path, records)

    def load_mapping(self, collection: str, file_path: Optional[Path] = None) -> Dict[str, Any]:
        path = file_path or self._default_path(collection)
        data = atomic_read_json(path, {})
        return data if isinstance(data, dict) else {}

    def save_mapping(self, collection: str, mapping: Dict[str, Any], file_path: Optional[Path] = None) -> None:
        path = file_path or self._default_path(collection)
        atomic_write_json(path, mapping)

    def upsert_item(
        self,
        collection: str,
        doc_id: str,
        payload: Dict[str, Any],
        id_field: str = "id",
        file_path: Optional[Path] = None,
    ) -> None:
        path = file_path or self._default_path(collection)
        with file_lock(path):
            records = self.load_list(collection, path)
            idx = next((i for i, r in enumerate(records) if r.get(id_field) == doc_id), None)
            if idx is not None:
                records[idx] = payload
            else:
                records.append(payload)
            self.save_list(collection, records, path)

    def delete_item(
        self,
        collection: str,
        doc_id: str,
        id_field: str = "id",
        file_path: Optional[Path] = None,
    ) -> bool:
        path = file_path or self._default_path(collection)
        with file_lock(path):
            records = self.load_list(collection, path)
            filtered = [r for r in records if r.get(id_field) != doc_id]
            if len(filtered) == len(records):
                return False
            self.save_list(collection, filtered, path)
            return True

    def load_audit_chain(self, file_path: Optional[Path] = None) -> List[Dict[str, Any]]:
        path = file_path or settings.AUDIT_LOG_FILE
        data = atomic_read_json(path, [])
        return data if isinstance(data, list) else []

    def append_audit_block(self, block: Dict[str, Any], file_path: Optional[Path] = None) -> None:
        path = file_path or settings.AUDIT_LOG_FILE
        with file_lock(path):
            chain = self.load_audit_chain(path)
            chain.append(block)
            atomic_write_json(path, chain)

    def health_check(self) -> Dict[str, Any]:
        ok = os.access(settings.DATA_DIR, os.W_OK)
        return {"backend": self.backend_name, "healthy": ok, "status": "ok" if ok else "degraded", "writable": ok}


class FirestoreStorageRepository(StorageRepository):
    """
    Cloud Firestore repository using Application Default Credentials (ADC) or an
    injected Firestore client (for tests). Keeps collections persistent across
    stateless Cloud Run / Render container restarts.
    """

    backend_name = "firestore"

    def __init__(self, client: Any = None, collection_prefix: str = "trustx_"):
        self._client = client
        self._prefix = collection_prefix
        self._lock = threading.RLock()

    def _get_client(self):
        if self._client is not None:
            return self._client
        try:
            import firebase_admin  # type: ignore
            from firebase_admin import firestore as fb_firestore  # type: ignore

            if not firebase_admin._apps:
                firebase_admin.initialize_app()
            self._client = fb_firestore.client()
            return self._client
        except ImportError:
            from google.cloud import firestore  # type: ignore

            self._client = firestore.Client(project=settings.FIREBASE_PROJECT_ID)
            return self._client

    def _col(self, name: str):
        return self._get_client().collection(f"{self._prefix}{name}")

    def load_list(self, collection: str, file_path: Optional[Path] = None) -> List[Dict[str, Any]]:
        docs = self._col(collection).stream()
        return [d.to_dict() for d in docs if d.to_dict() is not None]

    def save_list(self, collection: str, records: List[Dict[str, Any]], file_path: Optional[Path] = None) -> None:
        col = self._col(collection)
        id_keys = ("case_id", "report_id", "document_id", "application_id", "job_id", "email_id", "id")
        existing_ids = {d.id for d in col.stream()}
        written_ids = set()
        for idx, rec in enumerate(records):
            doc_id = next((str(rec[k]) for k in id_keys if rec.get(k)), f"item_{idx}")
            col.document(doc_id).set(rec)
            written_ids.add(doc_id)
        for stale_id in existing_ids - written_ids:
            col.document(stale_id).delete()

    def load_mapping(self, collection: str, file_path: Optional[Path] = None) -> Dict[str, Any]:
        docs = self._col(collection).stream()
        return {d.id: d.to_dict() for d in docs if d.to_dict() is not None}

    def save_mapping(self, collection: str, mapping: Dict[str, Any], file_path: Optional[Path] = None) -> None:
        col = self._col(collection)
        existing_ids = {d.id for d in col.stream()}
        for k, v in mapping.items():
            col.document(str(k)).set(v if isinstance(v, dict) else {"value": v})
        for stale_id in existing_ids - set(map(str, mapping.keys())):
            col.document(stale_id).delete()

    def upsert_item(
        self,
        collection: str,
        doc_id: str,
        payload: Dict[str, Any],
        id_field: str = "id",
        file_path: Optional[Path] = None,
    ) -> None:
        self._col(collection).document(str(doc_id)).set(payload)

    def delete_item(
        self,
        collection: str,
        doc_id: str,
        id_field: str = "id",
        file_path: Optional[Path] = None,
    ) -> bool:
        doc_ref = self._col(collection).document(str(doc_id))
        snap = doc_ref.get()
        if not getattr(snap, "exists", False):
            return False
        doc_ref.delete()
        return True

    def load_audit_chain(self, file_path: Optional[Path] = None) -> List[Dict[str, Any]]:
        docs = self._col("audit_chain").stream()
        blocks = [d.to_dict() for d in docs if d.to_dict() is not None]
        blocks.sort(key=lambda b: int(b.get("index", 0)))
        return blocks

    def append_audit_block(self, block: Dict[str, Any], file_path: Optional[Path] = None) -> None:
        with self._lock:
            idx = int(block["index"])
            doc_id = f"{idx:012d}"
            doc_ref = self._col("audit_chain").document(doc_id)
            snap = doc_ref.get()
            if getattr(snap, "exists", False):
                raise ValueError(f"Audit block index {idx} already exists (append-only violation).")
            doc_ref.set(block)

    def health_check(self) -> Dict[str, Any]:
        try:
            self._get_client()
            return {"backend": self.backend_name, "healthy": True, "status": "ok", "project_id": settings.FIREBASE_PROJECT_ID}
        except Exception as exc:
            return {"backend": self.backend_name, "healthy": False, "status": "error", "error": str(exc)}


_storage_instance: Optional[StorageRepository] = None
_storage_lock = threading.Lock()


def get_storage_backend() -> StorageRepository:
    """Return configured storage repository (json or firestore via STORAGE_BACKEND)."""
    global _storage_instance
    desired = os.getenv("STORAGE_BACKEND", getattr(settings, "STORAGE_BACKEND", "json")).strip().lower()
    with _storage_lock:
        if _storage_instance is None or _storage_instance.backend_name != desired:
            if desired == "firestore":
                _storage_instance = FirestoreStorageRepository()
            else:
                _storage_instance = JsonStorageRepository()
        return _storage_instance
