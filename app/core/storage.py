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
import logging
import os
from pathlib import Path
import threading
from typing import Any, Dict, List, Optional, Union

from app.core.config import settings

_storage_logger = logging.getLogger("trustx.storage")
_READ_ONLY_WARNING_MSG = (
    "STORAGE_BACKEND=firestore has no FIREBASE_SERVICE_ACCOUNT_JSON configured; "
    "starting in read-only mode (writes disabled)."
)


class ReadOnlyStorageError(RuntimeError):
    """Raised when a write is attempted while Firestore storage is running in read-only mode."""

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
    def get_item(
        self,
        collection: str,
        doc_id: str,
        id_field: str = "id",
        file_path: Optional[Path] = None,
    ) -> Optional[Dict[str, Any]]:
        """Fetch a single item by document ID."""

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

    def get_item(
        self,
        collection: str,
        doc_id: str,
        id_field: str = "id",
        file_path: Optional[Path] = None,
    ) -> Optional[Dict[str, Any]]:
        path = file_path or self._default_path(collection)
        with file_lock(path):
            if path.exists():
                raw = atomic_read_json(path, [])
                if isinstance(raw, dict):
                    val = raw.get(doc_id)
                    return val if isinstance(val, dict) else ({"value": val} if val is not None else None)
                if isinstance(raw, list):
                    for rec in raw:
                        if isinstance(rec, dict) and rec.get(id_field) == doc_id:
                            return rec
            return None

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


class _RestSnap:
    def __init__(self, doc_id: str, data: Optional[Dict[str, Any]]):
        self.id = doc_id
        self._data = data
        self.exists = data is not None

    def to_dict(self) -> Optional[Dict[str, Any]]:
        return dict(self._data) if self._data is not None else None


def _to_fs_value(val: Any) -> Dict[str, Any]:
    if val is None:
        return {"nullValue": None}
    if isinstance(val, bool):
        return {"booleanValue": val}
    if isinstance(val, int):
        return {"integerValue": str(val)}
    if isinstance(val, float):
        return {"doubleValue": val}
    if isinstance(val, str):
        return {"stringValue": val}
    if isinstance(val, list):
        return {"arrayValue": {"values": [_to_fs_value(v) for v in val]}}
    if isinstance(val, dict):
        return {"mapValue": {"fields": {str(k): _to_fs_value(v) for k, v in val.items()}}}
    return {"stringValue": str(val)}


def _from_fs_value(val: Dict[str, Any]) -> Any:
    if "nullValue" in val:
        return None
    if "booleanValue" in val:
        return bool(val["booleanValue"])
    if "integerValue" in val:
        return int(val["integerValue"])
    if "doubleValue" in val:
        return float(val["doubleValue"])
    if "stringValue" in val:
        return val["stringValue"]
    if "timestampValue" in val:
        return val["timestampValue"]
    if "arrayValue" in val:
        return [_from_fs_value(v) for v in val["arrayValue"].get("values", [])]
    if "mapValue" in val:
        return {k: _from_fs_value(v) for k, v in val["mapValue"].get("fields", {}).items()}
    return None


class _RestDocRef:
    def __init__(self, client: "_RestFirestoreClient", collection: str, doc_id: str):
        self._client = client
        self._collection = collection
        self._doc_id = doc_id

    def get(self) -> _RestSnap:
        return self._client._get_doc(self._collection, self._doc_id)

    def set(self, data: Dict[str, Any]) -> None:
        self._client._set_doc(self._collection, self._doc_id, data)

    def delete(self) -> None:
        self._client._delete_doc(self._collection, self._doc_id)


class _RestCollectionRef:
    def __init__(self, client: "_RestFirestoreClient", collection: str):
        self._client = client
        self._collection = collection

    def document(self, doc_id: str) -> _RestDocRef:
        return _RestDocRef(self._client, self._collection, doc_id)

    def stream(self) -> List[_RestSnap]:
        return self._client._list_docs(self._collection)


class _RestFirestoreClient:
    """Zero-extra-dependency Firestore REST client authenticated via GCP ADC (`google-auth`)."""

    def __init__(self, project_id: str):
        import google.auth
        import google.auth.transport.requests
        import httpx
        from app.core.firebase_credentials import (
            get_firebase_service_account_info,
            get_google_service_account_credentials,
        )

        self.project_id = project_id
        sa_info = get_firebase_service_account_info()
        sa_creds = get_google_service_account_credentials(
            scopes=["https://www.googleapis.com/auth/datastore"]
        )
        if sa_creds is not None:
            self._creds = sa_creds
            if not self.project_id and sa_info and sa_info.get("project_id"):
                self.project_id = str(sa_info["project_id"])
        else:
            self._creds, detected_project = google.auth.default(
                scopes=["https://www.googleapis.com/auth/datastore"]
            )
            if not self.project_id and detected_project:
                self.project_id = detected_project
        self._auth_req = google.auth.transport.requests.Request()
        self._http = httpx.Client(timeout=15.0)
        self._base = f"https://firestore.googleapis.com/v1/projects/{self.project_id}/databases/(default)/documents"

    def _headers(self) -> Dict[str, str]:
        if not self._creds.valid:
            self._creds.refresh(self._auth_req)
        return {"Authorization": f"Bearer {self._creds.token}", "Content-Type": "application/json"}

    def collection(self, name: str) -> _RestCollectionRef:
        return _RestCollectionRef(self, name)

    def _get_doc(self, col: str, doc_id: str) -> _RestSnap:
        resp = self._http.get(f"{self._base}/{col}/{doc_id}", headers=self._headers())
        if resp.status_code == 404:
            return _RestSnap(doc_id, None)
        resp.raise_for_status()
        fields = resp.json().get("fields", {})
        return _RestSnap(doc_id, {k: _from_fs_value(v) for k, v in fields.items()})

    def _set_doc(self, col: str, doc_id: str, data: Dict[str, Any]) -> None:
        body = {"fields": {str(k): _to_fs_value(v) for k, v in data.items()}}
        resp = self._http.patch(f"{self._base}/{col}/{doc_id}", headers=self._headers(), json=body)
        resp.raise_for_status()

    def _delete_doc(self, col: str, doc_id: str) -> None:
        resp = self._http.delete(f"{self._base}/{col}/{doc_id}", headers=self._headers())
        if resp.status_code not in (200, 204, 404):
            resp.raise_for_status()

    def _list_docs(self, col: str) -> List[_RestSnap]:
        snaps: List[_RestSnap] = []
        page_token: Optional[str] = None
        while True:
            params: Dict[str, Any] = {"pageSize": 500}
            if page_token:
                params["pageToken"] = page_token
            resp = self._http.get(f"{self._base}/{col}", headers=self._headers(), params=params)
            if resp.status_code == 404:
                break
            resp.raise_for_status()
            payload = resp.json()
            for doc in payload.get("documents", []):
                doc_id = doc["name"].rsplit("/", 1)[-1]
                fields = doc.get("fields", {})
                snaps.append(_RestSnap(doc_id, {k: _from_fs_value(v) for k, v in fields.items()}))
            page_token = payload.get("nextPageToken")
            if not page_token:
                break
        return snaps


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
        self._read_only_warning_logged = False

    @property
    def read_only(self) -> bool:
        """True when no Firestore client or service-account credentials are configured."""
        if self._client is not None:
            return False
        from app.core.firebase_credentials import is_firestore_credentials_missing

        return is_firestore_credentials_missing()

    def _warn_read_only_once(self) -> None:
        if not self._read_only_warning_logged:
            self._read_only_warning_logged = True
            _storage_logger.warning("[TrustX Startup] %s", _READ_ONLY_WARNING_MSG)

    def _assert_writable(self) -> None:
        if self.read_only:
            self._warn_read_only_once()
            raise ReadOnlyStorageError(_READ_ONLY_WARNING_MSG)

    def _get_client(self):
        if self._client is not None:
            return self._client
        if self.read_only:
            self._warn_read_only_once()
            raise ReadOnlyStorageError(_READ_ONLY_WARNING_MSG)
        from app.core.firebase_credentials import (
            get_firebase_service_account_info,
            get_google_service_account_credentials,
            initialize_firebase_admin,
        )

        try:
            from firebase_admin import firestore as fb_firestore  # type: ignore

            initialize_firebase_admin()
            self._client = fb_firestore.client()
            return self._client
        except ImportError:
            try:
                from google.cloud import firestore  # type: ignore

                sa_info = get_firebase_service_account_info()
                sa_creds = get_google_service_account_credentials()
                project_id = (
                    str(sa_info.get("project_id"))
                    if sa_info and sa_info.get("project_id")
                    else settings.FIREBASE_PROJECT_ID
                )
                self._client = firestore.Client(project=project_id, credentials=sa_creds)
                return self._client
            except ImportError:
                self._client = _RestFirestoreClient(project_id=settings.FIREBASE_PROJECT_ID)
                return self._client

    def _col(self, name: str):
        return self._get_client().collection(f"{self._prefix}{name}")

    def load_list(self, collection: str, file_path: Optional[Path] = None) -> List[Dict[str, Any]]:
        if self.read_only:
            self._warn_read_only_once()
            return []
        docs = self._col(collection).stream()
        return [d.to_dict() for d in docs if d.to_dict() is not None]

    def save_list(self, collection: str, records: List[Dict[str, Any]], file_path: Optional[Path] = None) -> None:
        self._assert_writable()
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
        if self.read_only:
            self._warn_read_only_once()
            return {}
        docs = self._col(collection).stream()
        return {d.id: d.to_dict() for d in docs if d.to_dict() is not None}

    def save_mapping(self, collection: str, mapping: Dict[str, Any], file_path: Optional[Path] = None) -> None:
        self._assert_writable()
        col = self._col(collection)
        existing_ids = {d.id for d in col.stream()}
        for k, v in mapping.items():
            col.document(str(k)).set(v if isinstance(v, dict) else {"value": v})
        for stale_id in existing_ids - set(map(str, mapping.keys())):
            col.document(stale_id).delete()

    def get_item(
        self,
        collection: str,
        doc_id: str,
        id_field: str = "id",
        file_path: Optional[Path] = None,
    ) -> Optional[Dict[str, Any]]:
        if self.read_only:
            self._warn_read_only_once()
            return None
        snap = self._col(collection).document(str(doc_id)).get()
        if not getattr(snap, "exists", False):
            return None
        return snap.to_dict()

    def upsert_item(
        self,
        collection: str,
        doc_id: str,
        payload: Dict[str, Any],
        id_field: str = "id",
        file_path: Optional[Path] = None,
    ) -> None:
        self._assert_writable()
        self._col(collection).document(str(doc_id)).set(payload)

    def delete_item(
        self,
        collection: str,
        doc_id: str,
        id_field: str = "id",
        file_path: Optional[Path] = None,
    ) -> bool:
        self._assert_writable()
        doc_ref = self._col(collection).document(str(doc_id))
        snap = doc_ref.get()
        if not getattr(snap, "exists", False):
            return False
        doc_ref.delete()
        return True

    def load_audit_chain(self, file_path: Optional[Path] = None) -> List[Dict[str, Any]]:
        if self.read_only:
            self._warn_read_only_once()
            return []
        docs = self._col("audit_chain").stream()
        blocks = [d.to_dict() for d in docs if d.to_dict() is not None]
        blocks.sort(key=lambda b: int(b.get("index", 0)))
        return blocks

    def append_audit_block(self, block: Dict[str, Any], file_path: Optional[Path] = None) -> None:
        self._assert_writable()
        with self._lock:
            idx = int(block["index"])
            doc_id = f"{idx:012d}"
            doc_ref = self._col("audit_chain").document(doc_id)
            snap = doc_ref.get()
            if getattr(snap, "exists", False):
                raise ValueError(f"Audit block index {idx} already exists (append-only violation).")
            doc_ref.set(block)

    def health_check(self) -> Dict[str, Any]:
        if self.read_only:
            self._warn_read_only_once()
            return {
                "backend": self.backend_name,
                "healthy": False,
                "status": "read_only",
                "read_only": True,
                "writable": False,
                "reason": _READ_ONLY_WARNING_MSG,
                "project_id": settings.FIREBASE_PROJECT_ID,
            }
        try:
            self._get_client()
            return {
                "backend": self.backend_name,
                "healthy": True,
                "status": "ok",
                "read_only": False,
                "writable": True,
                "project_id": settings.FIREBASE_PROJECT_ID,
            }
        except Exception as exc:
            return {
                "backend": self.backend_name,
                "healthy": False,
                "status": "error",
                "read_only": False,
                "writable": False,
                "error": str(exc),
            }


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
