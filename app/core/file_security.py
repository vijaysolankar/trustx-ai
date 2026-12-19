"""
TrustX AI - Secure File Upload Validation, Sanitization & Access Control
- Enforces decompression-bomb protection (Image.MAX_IMAGE_PIXELS)
- Validates file sizes, magic-byte signatures, and extension/MIME congruence
- Strips EXIF / GPS metadata from stored image artifacts
- Generates unguessable filenames (secrets.token_urlsafe)
- Enforces strict path containment inside settings.UPLOAD_DIR
- Tracks file ownership for authenticated /api/files/{kind}/{filename} downloads
"""

import io
import json
import os
import re
import secrets
import threading
from pathlib import Path
from typing import Dict, Optional, Tuple, Any

from fastapi import HTTPException, status
from PIL import Image, ImageOps
import pypdf

from app.core.config import settings

# Prevent decompression-bomb attacks on Pillow image decoding (~40 megapixels max)
MAX_IMAGE_PIXELS = 40_000_000
Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS

DEFAULT_MAX_UPLOAD_BYTES = 25 * 1024 * 1024

ALLOWED_FILE_KINDS = {
    "uploads": settings.UPLOAD_DIR,
    "documents": settings.UPLOAD_DIR,
    "selfies": settings.UPLOAD_DIR,
    "evidence": settings.UPLOAD_DIR,
    "media": settings.UPLOAD_DIR / "media",
}

_SAFE_FILENAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$")

_MIME_ALLOWED_EXTENSIONS = {
    "image/jpeg": {".jpg", ".jpeg", ".jpe", ".jfif"},
    "image/png": {".png"},
    "image/webp": {".webp"},
    "application/pdf": {".pdf"},
    "video/mp4": {".mp4", ".m4v"},
    "video/quicktime": {".mov", ".qt"},
    "video/webm": {".webm"},
}

_MIME_CANONICAL_EXT = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
    "video/mp4": ".mp4",
    "video/quicktime": ".mov",
    "video/webm": ".webm",
}


def generate_secure_filename(prefix: str, ext: str = ".jpg") -> str:
    """Generate an unguessable filename using cryptographically random tokens."""
    clean_prefix = re.sub(r"[^A-Za-z0-9_-]", "", prefix)[:24] or "asset"
    clean_ext = ext if ext.startswith(".") else f".{ext}"
    clean_ext = re.sub(r"[^A-Za-z0-9.]", "", clean_ext.lower())[:8] or ".bin"
    return f"{clean_prefix}_{secrets.token_urlsafe(18)}{clean_ext}"


def detect_magic_mime(file_bytes: bytes) -> Tuple[Optional[str], str]:
    """Inspect magic bytes to determine real content MIME type."""
    if not file_bytes:
        return None, "Uploaded file payload is empty (0 bytes)."
    if file_bytes.startswith(b"%PDF-"):
        return "application/pdf", "PDF Document"
    if file_bytes.startswith(b"\xff\xd8\xff"):
        return "image/jpeg", "JPEG Image"
    if file_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png", "PNG Image"
    if len(file_bytes) >= 12 and file_bytes[:4] == b"RIFF" and file_bytes[8:12] == b"WEBP":
        return "image/webp", "WebP Image"
    if len(file_bytes) >= 12 and file_bytes[4:8] == b"ftyp":
        brand = file_bytes[8:12].lower()
        if brand in (b"qt  ", b"moov"):
            return "video/quicktime", "QuickTime Video"
        return "video/mp4", "MP4 Video"
    if len(file_bytes) >= 8 and file_bytes[4:8] in (b"moov", b"wide", b"free", b"mdat"):
        return "video/quicktime", "QuickTime Video"
    if file_bytes.startswith(b"\x1a\x45\xdf\xa3"):
        return "video/webm", "WebM Video"
    return None, "File signature does not match an allowed format (JPEG, PNG, WebP, or PDF)."


def validate_upload_payload(
    file_bytes: bytes,
    filename: Optional[str],
    *,
    declared_content_type: Optional[str] = None,
    allow_pdf: bool = True,
    allow_video: bool = False,
    max_bytes: int = DEFAULT_MAX_UPLOAD_BYTES,
    label: str = "File",
) -> Tuple[str, str]:
    """
    Validate uploaded bytes against size, magic bytes, extension, MIME, and decompression bombs.
    Returns (detected_mime, canonical_extension).
    Raises HTTPException(400) on any validation failure.
    """
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{label} payload is empty (0 bytes).",
        )
    if len(file_bytes) > max_bytes:
        mb = max(1, max_bytes // (1024 * 1024))
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{label} file size exceeds {mb}MB limit.",
        )

    mime, desc = detect_magic_mime(file_bytes)
    if not mime:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{label} validation failed: {desc}",
        )

    if mime == "application/pdf" and not allow_pdf:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{label} must be an image (JPEG, PNG, WebP); PDF is not supported for this field.",
        )
    if mime.startswith("video/") and not allow_video:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{label} video format is not permitted on this endpoint.",
        )

    # Check extension congruence when an extension is provided
    ext = os.path.splitext(os.path.basename(filename or ""))[1].lower()
    allowed_exts = _MIME_ALLOWED_EXTENSIONS.get(mime, set())
    if ext and ext not in allowed_exts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{label} extension '{ext}' does not match detected content type ({mime}).",
        )

    # Reject clearly mismatched declared MIME family (e.g. text/html pretending to be image)
    if declared_content_type:
        decl = declared_content_type.split(";")[0].strip().lower()
        if decl and decl != "application/octet-stream":
            decl_family = decl.split("/")[0]
            real_family = mime.split("/")[0]
            if decl != mime and not (
                decl_family == real_family and real_family in ("image", "video")
            ):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"{label} Content-Type '{decl}' does not match detected signature ({mime}).",
                )

    # Structural / decompression-bomb verification
    if mime.startswith("image/"):
        try:
            bio = io.BytesIO(file_bytes)
            with Image.open(bio) as im:
                im.verify()
            bio.seek(0)
            with Image.open(bio) as im:
                w, h = im.size
                if w * h > MAX_IMAGE_PIXELS:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"{label} resolution exceeds safe pixel limit.",
                    )
                if w < 8 or h < 8:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"{label} dimensions ({w}x{h}) are too small.",
                    )
                im.load()
        except HTTPException:
            raise
        except Image.DecompressionBombError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{label} rejected: image exceeds maximum allowed pixel dimensions.",
            )
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{label} image decoding failed: {exc}",
            )
    elif mime == "application/pdf":
        try:
            reader = pypdf.PdfReader(io.BytesIO(file_bytes))
            if len(reader.pages) < 1:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"{label} PDF contains no pages.",
                )
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{label} PDF structural verification failed: {exc}",
            )

    return mime, _MIME_CANONICAL_EXT.get(mime, ".bin")


def sanitize_image_to_bytes(img: Image.Image, fmt: str = "JPEG", quality: int = 95) -> bytes:
    """Return EXIF/GPS-stripped image bytes in memory without touching local disk."""
    oriented = ImageOps.exif_transpose(img)
    rgb = oriented.convert("RGB") if fmt.upper() == "JPEG" else oriented
    clean = Image.frombytes(rgb.mode, rgb.size, rgb.tobytes())
    out = io.BytesIO()
    save_kwargs: Dict[str, Any] = {}
    if fmt.upper() in ("JPEG", "WEBP"):
        save_kwargs["quality"] = quality
    clean.save(out, fmt.upper(), **save_kwargs)
    return out.getvalue()


def save_sanitized_image(img: Image.Image, dest_path: Path, fmt: str = "JPEG", quality: int = 95) -> None:
    """
    Save a PIL image stripped of all EXIF / GPS metadata.
    Applies EXIF orientation first if present, then creates a clean pixel buffer.
    """
    os.makedirs(dest_path.parent, exist_ok=True)
    data = sanitize_image_to_bytes(img, fmt=fmt, quality=quality)
    with open(dest_path, "wb") as f:
        f.write(data)


def strip_exif_gps_bytes(file_bytes: bytes, mime: str) -> bytes:
    """Strip EXIF/GPS metadata from raw JPEG/PNG/WebP bytes before writing to disk."""
    if not mime.startswith("image/"):
        return file_bytes
    fmt_map = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}
    target_fmt = fmt_map.get(mime)
    if not target_fmt:
        return file_bytes
    with Image.open(io.BytesIO(file_bytes)) as img:
        oriented = ImageOps.exif_transpose(img)
        if target_fmt == "JPEG":
            oriented = oriented.convert("RGB")
        clean = Image.frombytes(oriented.mode, oriented.size, oriented.tobytes())
        out = io.BytesIO()
        if target_fmt in ("JPEG", "WEBP"):
            clean.save(out, target_fmt, quality=95)
        else:
            clean.save(out, target_fmt)
        return out.getvalue()


def safe_resolve_upload_path(kind: str, filename: str) -> Path:
    """
    Resolve a requested upload file path strictly within settings.UPLOAD_DIR.
    Blocks path traversal, separators, null bytes, and symlink escapes.
    """
    clean_kind = (kind or "").strip().lower()
    if clean_kind not in ALLOWED_FILE_KINDS:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unknown file category.")

    if not filename or "/" in filename or "\\" in filename or "\x00" in filename or ".." in filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid filename.")
    if not _SAFE_FILENAME_RE.match(filename):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid filename format.")

    base_dir = ALLOWED_FILE_KINDS[clean_kind].resolve()
    upload_root = settings.UPLOAD_DIR.resolve()
    candidate = (base_dir / filename).resolve()

    if not candidate.is_relative_to(base_dir) or not candidate.is_relative_to(upload_root):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied: invalid file path.")

    return candidate


class FileOwnerRegistry:
    """Thread-safe registry mapping uploaded filenames to their owner_uid (JSON or Firestore)."""

    def __init__(self, registry_path: Optional[Path] = None, repository: Optional[Any] = None):
        self._custom_path = registry_path is not None
        self.registry_path = registry_path or (settings.DATA_DIR / "file_owners.json")
        self._repository = repository
        self._lock = threading.Lock()

    def _repo(self):
        if self._repository is not None:
            return self._repository
        from app.core.storage import get_storage_backend

        return get_storage_backend()

    def _read(self) -> Dict[str, str]:
        if not self.registry_path.exists():
            return {}
        try:
            with open(self.registry_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                return data if isinstance(data, dict) else {}
        except Exception:
            return {}

    def _write(self, data: Dict[str, str]) -> None:
        os.makedirs(self.registry_path.parent, exist_ok=True)
        tmp_path = self.registry_path.with_suffix(".json.tmp")
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)
        os.replace(tmp_path, self.registry_path)

    def register(self, filename: str, owner_uid: Optional[str]) -> None:
        if not filename or not owner_uid:
            return
        repo = self._repo()
        if not self._custom_path and (self._repository is not None or repo.backend_name == "firestore"):
            repo.upsert_item("file_owners", filename, {"id": filename, "owner_uid": str(owner_uid)})
            return
        with self._lock:
            data = self._read()
            data[filename] = str(owner_uid)
            self._write(data)

    def get_owner(self, filename: str) -> Optional[str]:
        if not filename:
            return None
        repo = self._repo()
        if not self._custom_path and (self._repository is not None or repo.backend_name == "firestore"):
            rec = repo.get_item("file_owners", filename)
            return str(rec["owner_uid"]) if isinstance(rec, dict) and rec.get("owner_uid") else None
        with self._lock:
            return self._read().get(filename)


file_owner_registry = FileOwnerRegistry()
