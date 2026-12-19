"""
TrustX AI - Provenance and Content Credentials Service
Integrates C2PA (Coalition for Content Provenance and Authenticity) standard verification
via c2pa-python SDK, extracts EXIF file metadata, detects editing software signatures,
and computes cryptographic asset digests (SHA-256 and MD5).
"""

import io
import os
import json
import hashlib
import importlib.util
from typing import Dict, Any, List, Optional, Tuple
from PIL import Image, ExifTags

HAS_C2PA = importlib.util.find_spec("c2pa") is not None

from app.models.schemas import ProvenanceResult, C2PAStatus

class ProvenanceService:
    KNOWN_EDITING_SOFTWARE = [
        "photoshop", "gimp", "lightroom", "canva", "photopea", "picsart",
        "midjourney", "stable diffusion", "dall-e", "adobe firefly",
        "affinity photo", "snapseed", "pixlr", "paint.net", "facetune"
    ]

    @staticmethod
    def compute_hashes(file_bytes: bytes) -> Tuple[str, str]:
        """Compute SHA-256 and MD5 cryptographic digests."""
        sha256 = hashlib.sha256(file_bytes).hexdigest()
        md5 = hashlib.md5(file_bytes).hexdigest()
        return sha256, md5

    def extract_c2pa_manifest(self, file_path_or_bytes: Any) -> Dict[str, Any]:
        """
        Inspects asset for C2PA JUMBF Content Credentials manifest using c2pa-python.
        Returns normalized status: VALID, INVALID, NOT_FOUND, or UNSUPPORTED.
        """
        if not HAS_C2PA:
            return {
                "status": C2PAStatus.UNSUPPORTED,
                "has_manifest": False,
                "findings": ["C2PA verification SDK not installed on server."],
                "assertions": [],
                "ai_declarations": []
            }

        import c2pa

        temp_path = None
        try:
            if isinstance(file_path_or_bytes, bytes):
                import tempfile
                with tempfile.NamedTemporaryFile(delete=False) as tf:
                    tf.write(file_path_or_bytes)
                    temp_path = tf.name
                target = temp_path
            else:
                target = str(file_path_or_bytes)

            with c2pa.Reader(target) as reader:
                manifest_json = reader.json()
                manifest_data = json.loads(manifest_json) if isinstance(manifest_json, str) else manifest_json

                active_manifest = manifest_data.get("active_manifest") or {}
                claim_gen = active_manifest.get("claim_generator") or manifest_data.get("claim_generator")
                title = active_manifest.get("title") or manifest_data.get("title")
                assertions = active_manifest.get("assertions") or []
                
                # Check for AI declarations in assertions
                ai_declarations = []
                for ass in assertions:
                    label = str(ass.get("label", "")).lower()
                    data = str(ass.get("data", "")).lower()
                    if "ai" in label or "synthetic" in label or "generative" in label or "ai" in data:
                        ai_declarations.append(f"Assertion {ass.get('label')}: {str(ass.get('data'))[:120]}")

                # Check signing validation
                is_valid = reader.is_valid() if hasattr(reader, "is_valid") else True
                status = C2PAStatus.VALID if is_valid else C2PAStatus.INVALID

                findings = [
                    f"C2PA Content Credentials found: {title or 'Asset Manifest'}.",
                    f"Claim Generator: {claim_gen or 'Unknown'}.",
                    f"Credential Validation State: {'VALID' if is_valid else 'INVALID'}."
                ]
                if ai_declarations:
                    findings.append(f"Declared AI Assertions: {', '.join(ai_declarations)}")

                return {
                    "status": status,
                    "has_manifest": True,
                    "title": title,
                    "claim_generator": claim_gen,
                    "issuer": active_manifest.get("signature_info", {}).get("issuer"),
                    "assertions": assertions,
                    "ai_declarations": ai_declarations,
                    "findings": findings
                }
        except c2pa.C2paError as e:
            err_str = str(e)
            if "ManifestNotFound" in err_str or "no JUMBF data found" in err_str:
                return {
                    "status": C2PAStatus.NOT_FOUND,
                    "has_manifest": False,
                    "findings": [
                        "No C2PA Content Credentials manifest detected. This is typical for direct camera captures and unmanaged web media.",
                        "Standard Note: Absence of C2PA credentials must never be interpreted as proof of AI generation or tampering."
                    ],
                    "assertions": [],
                    "ai_declarations": []
                }
            return {
                "status": C2PAStatus.INVALID,
                "has_manifest": False,
                "findings": [f"C2PA manifest verification encountered structure error: {err_str[:120]}"],
                "assertions": [],
                "ai_declarations": []
            }
        except Exception as e:
            return {
                "status": C2PAStatus.NOT_FOUND,
                "has_manifest": False,
                "findings": [f"Provenance check: No Content Credentials present ({type(e).__name__})."],
                "assertions": [],
                "ai_declarations": []
            }
        finally:
            if temp_path and os.path.exists(temp_path):
                try:
                    os.remove(temp_path)
                except Exception:
                    pass

    def extract_image_exif(self, file_bytes: bytes) -> Dict[str, Any]:
        """Extracts standard EXIF metadata tags, camera information, and editing history."""
        exif_data: Dict[str, Any] = {}
        findings: List[str] = []
        anomalies: List[str] = []
        camera_make = None
        camera_model = None
        software = None
        capture_timestamp = None
        gps_present = False

        try:
            bio = io.BytesIO(file_bytes)
            with Image.open(bio) as img:
                raw_exif = img._getexif()
                if not raw_exif:
                    findings.append("No EXIF metadata block present in image. Standard for messaging apps and social media exports.")
                    return {
                        "exif_metadata": {},
                        "camera_make": None,
                        "camera_model": None,
                        "software": None,
                        "capture_timestamp": None,
                        "gps_coordinates_present": False,
                        "metadata_anomalies": [],
                        "findings": findings
                    }

                for tag_id, value in raw_exif.items():
                    tag_name = ExifTags.TAGS.get(tag_id, str(tag_id))
                    # Sanitize bytes or non-serializable objects
                    if isinstance(value, bytes):
                        continue
                    exif_data[tag_name] = str(value)[:200]

                camera_make = exif_data.get("Make")
                camera_model = exif_data.get("Model")
                software = exif_data.get("Software")
                capture_timestamp = exif_data.get("DateTimeOriginal") or exif_data.get("DateTime")
                gps_present = "GPSInfo" in exif_data

                if camera_make or camera_model:
                    findings.append(f"Camera Device Recorded: {camera_make or ''} {camera_model or ''}".strip())
                if software:
                    findings.append(f"Recorded Software in EXIF: '{software}'")
                    soft_lower = software.lower()
                    for tool in self.KNOWN_EDITING_SOFTWARE:
                        if tool in soft_lower:
                            anomalies.append(f"Editing software signature detected: '{tool.title()}' in EXIF metadata.")
                            findings.append(f"Flagged editing tool: {tool.title()}")
                            break

                if capture_timestamp:
                    findings.append(f"Original Capture Timestamp: {capture_timestamp}")

        except Exception as e:
            findings.append(f"EXIF parsing handled: {str(e)[:80]}")

        return {
            "exif_metadata": exif_data,
            "camera_make": camera_make,
            "camera_model": camera_model,
            "software": software,
            "capture_timestamp": capture_timestamp,
            "gps_coordinates_present": gps_present,
            "metadata_anomalies": anomalies,
            "findings": findings
        }

    def analyze_provenance(self, file_bytes: bytes, filename: str) -> ProvenanceResult:
        """Runs unified provenance and metadata verification."""
        sha256, md5 = self.compute_hashes(file_bytes)
        c2pa_res = self.extract_c2pa_manifest(file_bytes)
        exif_res = self.extract_image_exif(file_bytes) if filename.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')) else {
            "exif_metadata": {}, "camera_make": None, "camera_model": None, "software": None,
            "capture_timestamp": None, "gps_coordinates_present": False, "metadata_anomalies": [], "findings": []
        }

        combined_findings = []
        combined_findings.extend(c2pa_res.get("findings", []))
        combined_findings.extend(exif_res.get("findings", []))
        combined_findings.append(f"Asset Cryptographic Digest: SHA-256 {sha256[:16]}...")

        return ProvenanceResult(
            c2pa_status=c2pa_res.get("status", C2PAStatus.NOT_FOUND),
            has_c2pa_manifest=c2pa_res.get("has_manifest", False),
            manifest_title=c2pa_res.get("title"),
            claim_generator=c2pa_res.get("claim_generator"),
            issuer=c2pa_res.get("issuer"),
            assertions=c2pa_res.get("assertions", []),
            ai_declarations=c2pa_res.get("ai_declarations", []),
            exif_metadata=exif_res.get("exif_metadata", {}),
            camera_make=exif_res.get("camera_make"),
            camera_model=exif_res.get("camera_model"),
            software=exif_res.get("software"),
            capture_timestamp=exif_res.get("capture_timestamp"),
            gps_coordinates_present=exif_res.get("gps_coordinates_present", False),
            sha256_hash=sha256,
            md5_hash=md5,
            metadata_anomalies=exif_res.get("metadata_anomalies", []),
            findings=combined_findings
        )

provenance_service = ProvenanceService()
