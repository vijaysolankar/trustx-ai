"""
TrustX AI - Persistent Blob Storage Abstraction (Local Disk vs. Firebase Storage)
Stores uploaded identity documents, selfies, and evidence privately in Firebase Storage
in production (STORAGE_BACKEND=firestore / BLOB_STORAGE_BACKEND=firebase_storage) so
nothing important lives on ephemeral container disks.
"""

from abc import ABC, abstractmethod
import base64
import datetime
import hashlib
import os
from pathlib import Path
import threading
from typing import Any, Dict, Optional, Tuple
from urllib.parse import quote

from app.core.config import settings
from app.core.file_security import ALLOWED_FILE_KINDS, safe_resolve_upload_path


def _guess_content_type(filename: str) -> str:
    lower = (filename or "").lower()
    if lower.endswith(".png"):
        return "image/png"
    if lower.endswith(".webp"):
        return "image/webp"
    if lower.endswith(".pdf"):
        return "application/pdf"
    if lower.endswith(".mp4") or lower.endswith(".m4v"):
        return "video/mp4"
    if lower.endswith(".mov"):
        return "video/quicktime"
    if lower.endswith(".webm"):
        return "video/webm"
    return "image/jpeg"


class BlobStorageBackend(ABC):
    """Abstract storage for private uploaded identity files and evidence."""

    backend_name: str = "abstract"

    @abstractmethod
    def save_bytes(
        self,
        kind: str,
        filename: str,
        data: bytes,
        content_type: Optional[str] = None,
        owner_uid: Optional[str] = None,
    ) -> str:
        """Persist bytes under kind/filename and return the storage location identifier."""

    @abstractmethod
    def read_bytes(self, kind: str, filename: str) -> Optional[Tuple[bytes, str]]:
        """Read bytes and content_type for kind/filename, or None if missing."""

    @abstractmethod
    def delete_bytes(self, kind: str, filename: str) -> bool:
        """Delete object if present."""

    @abstractmethod
    def exists(self, kind: str, filename: str) -> bool:
        """Return True if object exists."""

    def generate_signed_url(self, kind: str, filename: str, expires_seconds: int = 300) -> Optional[str]:
        """Generate a short-lived signed URL when supported by the backend."""
        return None


class LocalBlobStorage(BlobStorageBackend):
    """Local filesystem storage inside settings.UPLOAD_DIR for dev/test."""

    backend_name = "local"

    def save_bytes(
        self,
        kind: str,
        filename: str,
        data: bytes,
        content_type: Optional[str] = None,
        owner_uid: Optional[str] = None,
    ) -> str:
        dest_path = safe_resolve_upload_path(kind, filename)
        os.makedirs(dest_path.parent, exist_ok=True)
        tmp_path = dest_path.with_name(f".{dest_path.name}.{os.getpid()}.{threading.get_ident()}.tmp")
        with open(tmp_path, "wb") as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_path, dest_path)
        return str(dest_path)

    def read_bytes(self, kind: str, filename: str) -> Optional[Tuple[bytes, str]]:
        path = safe_resolve_upload_path(kind, filename)
        if not path.exists() or not path.is_file():
            return None
        return path.read_bytes(), _guess_content_type(filename)

    def delete_bytes(self, kind: str, filename: str) -> bool:
        path = safe_resolve_upload_path(kind, filename)
        if path.exists() and path.is_file():
            path.unlink()
            return True
        return False

    def exists(self, kind: str, filename: str) -> bool:
        path = safe_resolve_upload_path(kind, filename)
        return path.exists() and path.is_file()


class _RestStorageClient:
    """Zero-extra-dependency GCS / Firebase Storage REST client using google-auth + httpx."""

    def __init__(self, bucket_name: str):
        import google.auth
        import google.auth.transport.requests
        import httpx
        from app.core.firebase_credentials import get_google_service_account_credentials

        self.bucket_name = bucket_name
        sa_creds = get_google_service_account_credentials(
            scopes=["https://www.googleapis.com/auth/devstorage.read_write"]
        )
        if sa_creds is not None:
            self._creds = sa_creds
        else:
            self._creds, _ = google.auth.default(
                scopes=["https://www.googleapis.com/auth/devstorage.read_write"]
            )
        self._auth_req = google.auth.transport.requests.Request()
        self._http = httpx.Client(timeout=30.0)

    def _auth_header(self) -> Dict[str, str]:
        if not self._creds.valid:
            self._creds.refresh(self._auth_req)
        return {"Authorization": f"Bearer {self._creds.token}"}

    def upload_object(
        self,
        object_path: str,
        data: bytes,
        content_type: str,
        metadata: Optional[Dict[str, str]] = None,
    ) -> None:
        url = (
            f"https://storage.googleapis.com/upload/storage/v1/b/{self.bucket_name}/o"
            f"?uploadType=media&name={quote(object_path, safe='')}"
        )
        headers = {
            **self._auth_header(),
            "Content-Type": content_type,
        }
        resp = self._http.post(url, headers=headers, content=data)
        resp.raise_for_status()
        if metadata:
            meta_url = (
                f"https://storage.googleapis.com/storage/v1/b/{self.bucket_name}/o/"
                f"{quote(object_path, safe='')}"
            )
            self._http.patch(
                meta_url,
                headers={**self._auth_header(), "Content-Type": "application/json"},
                json={"metadata": metadata},
            )

    def download_object(self, object_path: str) -> Optional[Tuple[bytes, str]]:
        url = (
            f"https://storage.googleapis.com/storage/v1/b/{self.bucket_name}/o/"
            f"{quote(object_path, safe='')}?alt=media"
        )
        resp = self._http.get(url, headers=self._auth_header())
        if resp.status_code == 404:
            return None
        resp.raise_for_status()
        ctype = resp.headers.get("content-type") or _guess_content_type(object_path)
        return resp.content, ctype

    def delete_object(self, object_path: str) -> bool:
        url = (
            f"https://storage.googleapis.com/storage/v1/b/{self.bucket_name}/o/"
            f"{quote(object_path, safe='')}"
        )
        resp = self._http.delete(url, headers=self._auth_header())
        if resp.status_code == 404:
            return False
        resp.raise_for_status()
        return True

    def object_exists(self, object_path: str) -> bool:
        url = (
            f"https://storage.googleapis.com/storage/v1/b/{self.bucket_name}/o/"
            f"{quote(object_path, safe='')}"
        )
        resp = self._http.get(url, headers=self._auth_header())
        if resp.status_code == 404:
            return False
        resp.raise_for_status()
        return True


class FirebaseBlobStorage(BlobStorageBackend):
    """
    Private Firebase Storage (Cloud Storage bucket) backend.
    Objects are stored under private prefix `private_uploads/{kind}/{filename}` (blocked
    from public client access in storage.rules) and served only via authenticated
    `/api/files/{kind}/{filename}` or short-lived V4 signed URLs.
    """

    backend_name = "firebase_storage"

    def __init__(
        self,
        bucket_name: Optional[str] = None,
        client: Any = None,
        prefix: str = "private_uploads",
    ):
        self.bucket_name = (
            bucket_name
            or getattr(settings, "FIREBASE_STORAGE_BUCKET", None)
            or f"{settings.FIREBASE_PROJECT_ID}.firebasestorage.app"
        )
        self._client = client
        self._prefix = prefix.strip("/")

    def _get_client(self):
        if self._client is not None:
            return self._client
        self._client = _RestStorageClient(self.bucket_name)
        return self._client

    def _object_path(self, kind: str, filename: str) -> str:
        safe_resolve_upload_path(kind, filename)
        clean_kind = (kind or "uploads").strip().lower()
        return f"{self._prefix}/{clean_kind}/{filename}"

    def save_bytes(
        self,
        kind: str,
        filename: str,
        data: bytes,
        content_type: Optional[str] = None,
        owner_uid: Optional[str] = None,
    ) -> str:
        obj_path = self._object_path(kind, filename)
        ctype = content_type or _guess_content_type(filename)
        meta = {"owner_uid": str(owner_uid)} if owner_uid else None
        self._get_client().upload_object(obj_path, data, ctype, metadata=meta)
        return f"gs://{self.bucket_name}/{obj_path}"

    def read_bytes(self, kind: str, filename: str) -> Optional[Tuple[bytes, str]]:
        obj_path = self._object_path(kind, filename)
        res = self._get_client().download_object(obj_path)
        if res is not None:
            return res
        # Graceful read fallback if an unmigrated file exists locally during transition
        local_path = safe_resolve_upload_path(kind, filename)
        if local_path.exists() and local_path.is_file():
            return local_path.read_bytes(), _guess_content_type(filename)
        return None

    def delete_bytes(self, kind: str, filename: str) -> bool:
        obj_path = self._object_path(kind, filename)
        deleted = self._get_client().delete_object(obj_path)
        local_path = safe_resolve_upload_path(kind, filename)
        if local_path.exists() and local_path.is_file():
            local_path.unlink()
            deleted = True
        return deleted

    def exists(self, kind: str, filename: str) -> bool:
        obj_path = self._object_path(kind, filename)
        if self._get_client().object_exists(obj_path):
            return True
        local_path = safe_resolve_upload_path(kind, filename)
        return local_path.exists() and local_path.is_file()

    def generate_signed_url(self, kind: str, filename: str, expires_seconds: int = 300) -> Optional[str]:
        """Generate a V4 GCS signed URL when a service-account private key is configured."""
        from app.core.firebase_credentials import get_firebase_service_account_info

        info = get_firebase_service_account_info()
        if not info or not info.get("private_key") or not info.get("client_email"):
            return None
        try:
            from cryptography.hazmat.primitives import hashes, serialization
            from cryptography.hazmat.primitives.asymmetric import padding

            obj_path = self._object_path(kind, filename)
            now = datetime.datetime.now(datetime.timezone.utc)
            datestamp = now.strftime("%Y%m%d")
            timestamp = now.strftime("%Y%m%dT%H%M%SZ")
            client_email = str(info["client_email"])
            scope = f"{datestamp}/auto/storage/goog4_request"
            credential = f"{client_email}/{scope}"
            canonical_uri = f"/{self.bucket_name}/{quote(obj_path, safe='/')}"
            canonical_query = (
                f"X-Goog-Algorithm=GOOG4-RSA-SHA256"
                f"&X-Goog-Credential={quote(credential, safe='')}"
                f"&X-Goog-Date={timestamp}"
                f"&X-Goog-Expires={int(expires_seconds)}"
                f"&X-Goog-SignedHeaders=host"
            )
            canonical_request = (
                f"GET\n{canonical_uri}\n{canonical_query}\n"
                f"host:storage.googleapis.com\n\nhost\nUNSIGNED-PAYLOAD"
            )
            req_hash = hashlib.sha256(canonical_request.encode("utf-8")).hexdigest()
            string_to_sign = f"GOOG4-RSA-SHA256\n{timestamp}\n{scope}\n{req_hash}"
            private_key = serialization.load_pem_private_key(
                str(info["private_key"]).encode("utf-8"), password=None
            )
            sig = private_key.sign(
                string_to_sign.encode("utf-8"),
                padding.PKCS1v15(),
                hashes.SHA256(),
            ).hex()
            return f"https://storage.googleapis.com{canonical_uri}?{canonical_query}&X-Goog-Signature={sig}"
        except Exception:
            return None


_blob_storage_instance: Optional[BlobStorageBackend] = None
_blob_lock = threading.Lock()


def get_blob_storage() -> BlobStorageBackend:
    """Return configured blob storage backend (local or firebase_storage)."""
    global _blob_storage_instance
    desired = os.getenv("BLOB_STORAGE_BACKEND", "").strip().lower()
    if not desired:
        storage_backend = os.getenv("STORAGE_BACKEND", getattr(settings, "STORAGE_BACKEND", "json")).strip().lower()
        desired = "firebase_storage" if storage_backend == "firestore" else "local"
    with _blob_lock:
        if _blob_storage_instance is None or _blob_storage_instance.backend_name != desired:
            if desired == "firebase_storage":
                _blob_storage_instance = FirebaseBlobStorage()
            else:
                _blob_storage_instance = LocalBlobStorage()
        return _blob_storage_instance
