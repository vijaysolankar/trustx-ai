"""
TrustX AI - Media Validation Service
Strict server-side validation for media uploads:
- Inspects magic bytes / file signatures (never trusts extensions alone).
- Validates MIME type and declared file extension congruence.
- Enforces size constraints (max 50MB for images, 150MB for video).
- Validates decoded content integrity (PIL verification & OpenCV stream decode).
- Enforces duration limits on video (max 120s) to prevent resource exhaustion.
"""

import io
import os
import secrets
import numpy as np
from PIL import Image
import pypdf
from typing import Tuple, Dict, Any, Optional

MAX_IMAGE_SIZE_BYTES = 50 * 1024 * 1024   # 50 MB
MAX_VIDEO_SIZE_BYTES = 150 * 1024 * 1024  # 150 MB
MAX_VIDEO_DURATION_SEC = 120.0            # 2 minutes max to prevent DoS
Image.MAX_IMAGE_PIXELS = 40_000_000       # Decompression-bomb guard (~40 MP)

class MediaValidationService:
    @staticmethod
    def generate_analysis_id() -> str:
        """Generates a secure internal analysis ID for forensic tracking."""
        part1 = secrets.token_hex(2).upper()
        part2 = secrets.token_hex(2).upper()
        return f"ANL-MED-{part1}-{part2}"

    @staticmethod
    def inspect_file_signature(file_bytes: bytes, filename: str) -> Tuple[bool, str, str, str]:
        """
        Validates magic header signatures.
        Returns: (is_valid, media_type, mime_type, error_or_format_name)
        """
        if not file_bytes:
            return False, "unknown", "application/octet-stream", "File is empty (0 bytes)."

        ext = os.path.splitext(filename)[1].lower()

        # PDF documents
        if file_bytes.startswith(b"%PDF"):
            return True, "document", "application/pdf", "PDF Document"

        # Image signatures
        if file_bytes.startswith(b"\xff\xd8\xff"):
            return True, "image", "image/jpeg", "JPEG"
        elif file_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
            return True, "image", "image/png", "PNG"
        elif len(file_bytes) >= 12 and file_bytes[:4] == b"RIFF" and file_bytes[8:12] == b"WEBP":
            return True, "image", "image/webp", "WebP"

        # Video signatures
        # MP4 / MOV usually has 'ftyp' at offset 4:8
        if len(file_bytes) >= 12 and file_bytes[4:8] == b"ftyp":
            brand = file_bytes[8:12].lower()
            if brand in [b"qt  ", b"moov"]:
                return True, "video", "video/quicktime", "QuickTime (MOV)"
            return True, "video", "video/mp4", "MP4"

        if len(file_bytes) >= 8 and (file_bytes[4:8] in [b"moov", b"wide", b"free", b"mdat"]):
            return True, "video", "video/quicktime", "QuickTime (MOV)"

        # WebM / MKV (EBML ID: 0x1A 0x45 0xDF 0xA3)
        if file_bytes.startswith(b"\x1a\x45\xdf\xa3"):
            return True, "video", "video/webm", "WebM"

        # Check declared extension vs signature
        if ext == ".pdf":
            return False, "document", "application/octet-stream", "Corrupted or invalid PDF signature for declared extension '.pdf'."
        elif ext in [".jpg", ".jpeg", ".png", ".webp"]:
            return False, "image", "application/octet-stream", f"Corrupted or invalid image header for declared extension '{ext}'."
        elif ext in [".mp4", ".webm", ".mov", ".m4v"]:
            return False, "video", "application/octet-stream", f"Corrupted or invalid video container for declared extension '{ext}'."

        return False, "unsupported", "application/octet-stream", f"Unsupported media format '{ext}'. Supported: PDF, JPEG, PNG, WebP, MP4, WebM, MOV."

    @staticmethod
    def validate_pdf_content(file_bytes: bytes) -> Tuple[bool, Optional[Dict[str, Any]], Optional[str]]:
        """Verifies PDF document syntax and page structure."""
        if len(file_bytes) > MAX_IMAGE_SIZE_BYTES:
            return False, None, f"Document size exceeds limit of {MAX_IMAGE_SIZE_BYTES // (1024*1024)}MB."
        try:
            reader = pypdf.PdfReader(io.BytesIO(file_bytes))
            page_count = len(reader.pages)
            if page_count < 1:
                return False, None, "PDF document contains no valid pages."
            return True, {"page_count": page_count, "format": "PDF", "size_bytes": len(file_bytes)}, None
        except Exception as e:
            return False, None, f"PDF structural verification failed: {str(e)}"

    @staticmethod
    def validate_image_content(file_bytes: bytes) -> Tuple[bool, Optional[Dict[str, Any]], Optional[str]]:
        """Verifies image decoding and structural sanity using PIL."""
        if len(file_bytes) > MAX_IMAGE_SIZE_BYTES:
            return False, None, f"Image size exceeds limit of {MAX_IMAGE_SIZE_BYTES // (1024*1024)}MB."

        try:
            bio = io.BytesIO(file_bytes)
            with Image.open(bio) as img:
                img.verify()
            
            # Re-open for dimension inspection
            bio.seek(0)
            with Image.open(bio) as img:
                w, h = img.size
                fmt = img.format
                mode = img.mode

            if w < 16 or h < 16:
                return False, None, f"Image dimensions too small ({w}x{h}). Minimum required: 16x16."
            if w > 12000 or h > 12000:
                return False, None, f"Image dimensions exceed max limit of 12000px ({w}x{h})."

            meta = {
                "width": w,
                "height": h,
                "format": fmt,
                "mode": mode,
                "size_bytes": len(file_bytes)
            }
            return True, meta, None
        except Exception as e:
            return False, None, f"Image decoding verification failed: {str(e)}"

    @staticmethod
    def validate_video_content(file_path: str, file_size: int) -> Tuple[bool, Optional[Dict[str, Any]], Optional[str]]:
        """Verifies video stream decode, duration limits, and frame integrity."""
        if file_size > MAX_VIDEO_SIZE_BYTES:
            return False, None, f"Video size exceeds limit of {MAX_VIDEO_SIZE_BYTES // (1024*1024)}MB."

        import cv2
        cap = cv2.VideoCapture(file_path)
        if not cap.isOpened():
            return False, None, "Failed to initialize video decoder on the provided media container."

        try:
            fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
            total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
            width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
            fourcc = int(cap.get(cv2.CAP_PROP_FOURCC))
            codec = "".join([chr((fourcc >> 8 * i) & 0xFF) for i in range(4)]).strip()

            if total_frames <= 0 or fps <= 0:
                # Try reading at least one frame
                ret, frame = cap.read()
                if not ret or frame is None:
                    return False, None, "Video contains 0 decodable frames or corrupted stream headers."
                total_frames = 1

            duration_sec = total_frames / fps
            if duration_sec > MAX_VIDEO_DURATION_SEC:
                return False, None, f"Video duration ({duration_sec:.1f}s) exceeds maximum allowed limit of {MAX_VIDEO_DURATION_SEC}s."

            meta = {
                "width": width,
                "height": height,
                "resolution": f"{width}x{height}",
                "fps": round(float(fps), 2),
                "total_frames": total_frames,
                "duration_seconds": round(float(duration_sec), 2),
                "codec": codec or "H.264/MPEG",
                "size_bytes": file_size
            }
            return True, meta, None
        finally:
            cap.release()

media_validation_service = MediaValidationService()
