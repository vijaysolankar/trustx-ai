"""
TrustX AI - Applicant Verification, TID, Cryptographic Token & Certificate Store
Persists applicant verification applications, unique TrustX IDs (TID),
cryptographically secure verification tokens, and issued PDF certificates.
"""

import hashlib
import hmac
import json
import os
import re
import secrets
import threading
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from app.core.config import settings
from app.core.security import (
    get_all_secret_keys,
    salted_hash_candidates,
    salted_hash_with_version,
)
from app.core.storage import atomic_read_json, atomic_write_json, get_storage_backend
from app.models.schemas import (
    ApplicantVerificationPublicView,
    ApplicantVerificationStatus,
    CertificateRecord,
    OfficerVerificationView,
    PublicTokenVerificationResponse,
)


def mask_document_number(doc_number: str) -> str:
    """Mask sensitive identity numbers while retaining trailing characters for reference."""
    clean = (doc_number or "").strip()
    if len(clean) <= 4:
        return "****"
    return ("*" * max(4, len(clean) - 4)) + clean[-4:]


class VerificationStore:
    def __init__(
        self,
        verifications_file=None,
        tokens_file=None,
        certificates_file=None,
    ):
        self._custom_paths = (
            (verifications_file is not None)
            or (tokens_file is not None)
            or (certificates_file is not None)
        )
        self.verifications_file = verifications_file or (settings.DATA_DIR / "verifications.json")
        self.tokens_file = tokens_file or (settings.DATA_DIR / "verification_tokens.json")
        self.certificates_file = certificates_file or (settings.DATA_DIR / "certificates.json")
        self._lock = threading.Lock()
        self._ensure_stores()

    def _repo(self):
        return get_storage_backend()

    def _collection_for(self, path) -> str:
        if path == self.tokens_file:
            return "verification_tokens"
        if path == self.certificates_file:
            return "certificates"
        return "verifications"

    def _ensure_stores(self):
        if self._custom_paths or self._repo().backend_name == "json":
            for path, default in [
                (self.verifications_file, []),
                (self.tokens_file, {}),
                (self.certificates_file, {}),
            ]:
                os.makedirs(os.path.dirname(path), exist_ok=True)
                if not os.path.exists(path):
                    atomic_write_json(path, default)

    def _read_json(self, path, default):
        if not self._custom_paths and self._repo().backend_name == "firestore":
            col = self._collection_for(path)
            if isinstance(default, list):
                return self._repo().load_list(col)
            return self._repo().load_mapping(col)
        return atomic_read_json(path, default)

    def _write_json(self, path, data):
        if not self._custom_paths and self._repo().backend_name == "firestore":
            col = self._collection_for(path)
            if isinstance(data, list):
                self._repo().save_list(col, data)
            else:
                self._repo().save_mapping(col, data)
            return
        atomic_write_json(path, data)

    @staticmethod
    def _hash_secret(secret_value: str, secret_override: Optional[str] = None) -> str:
        key = (secret_override if secret_override is not None else settings.SECRET_KEY).encode("utf-8")
        return hmac.new(key, secret_value.encode("utf-8"), hashlib.sha256).hexdigest()

    @staticmethod
    def match_document_number(document_number: str, record: Dict[str, Any]) -> bool:
        """Match a document number against salted hashes across active & previous salts."""
        stored_hash = str(record.get("document_number_hash") or "").strip()
        if not stored_hash:
            return False
        candidates = salted_hash_candidates(document_number, include_legacy_unsalted=True)
        return any(hmac.compare_digest(stored_hash, cand) for cand in candidates)

    def generate_unique_tid_locked(self, existing_tids: set[str]) -> str:
        """Generate a collision-free TrustX ID (TID-YYYY-XXXXXXXX)."""
        year = time.strftime("%Y", time.gmtime())
        for _ in range(32):
            candidate = f"TID-{year}-{secrets.token_hex(4).upper()}"
            if candidate not in existing_tids:
                existing_tids.add(candidate)
                return candidate
        raise RuntimeError("Unable to allocate unique TrustX ID after retries.")

    def generate_unique_token_pair_locked(
        self, existing_token_ids: set[str]
    ) -> Tuple[str, str, str]:
        """
        Generate a cryptographically secure verification token pair:
        - token_id: public verification reference (VTOK-XXXX-XXXX-XXXX)
        - raw_secret: 256-bit cryptographic secret (never stored in plaintext)
        - token_hash: HMAC-SHA256 digest of raw_secret
        """
        for _ in range(32):
            token_id = (
                f"VTOK-{secrets.token_hex(2).upper()}-"
                f"{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}"
            )
            if token_id not in existing_token_ids:
                existing_token_ids.add(token_id)
                raw_secret = secrets.token_urlsafe(32)
                token_hash = self._hash_secret(raw_secret)
                return token_id, raw_secret, token_hash
        raise RuntimeError("Unable to allocate unique verification token ID.")

    def generate_unique_certificate_id_locked(self, existing_cert_ids: set[str]) -> str:
        year = time.strftime("%Y", time.gmtime())
        for _ in range(32):
            cert_id = f"CERT-{year}-{secrets.token_hex(4).upper()}"
            if cert_id not in existing_cert_ids:
                existing_cert_ids.add(cert_id)
                return cert_id
        raise RuntimeError("Unable to allocate unique certificate ID.")

    def _collect_existing_tids(self, records: List[Dict[str, Any]], tokens: Dict[str, Any]) -> set[str]:
        tids = {str(r["tid"]) for r in records if r.get("tid")}
        for tok in tokens.values():
            if tok.get("tid"):
                tids.add(str(tok["tid"]))
        return tids

    def allocate_tid_and_token(
        self,
        application_id: str,
        applicant_uid: str,
        applicant_name: str,
        credential_type: str,
        status: ApplicantVerificationStatus,
        existing_tid: Optional[str] = None,
    ) -> Dict[str, str]:
        """Ensure an application has a unique TID and cryptographic verification token registered."""
        with self._lock:
            records = self._read_json(self.verifications_file, [])
            tokens = self._read_json(self.tokens_file, {})
            existing_tids = self._collect_existing_tids(records, tokens)
            existing_token_ids = set(tokens.keys())

            # Reuse applicant's existing TID if already issued to them, else generate a new unique TID
            tid = existing_tid
            if not tid:
                prior = next(
                    (r.get("tid") for r in records if r.get("applicant_uid") == applicant_uid and r.get("tid")),
                    None,
                )
                tid = prior or self.generate_unique_tid_locked(existing_tids)

            existing_token = next(
                (t for t in tokens.values() if t.get("application_id") == application_id),
                None,
            )
            now_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
            if existing_token:
                token_id = existing_token["token_id"]
                existing_token["tid"] = tid
                existing_token["status"] = status.value
                existing_token["applicant_name"] = applicant_name
                existing_token["credential_type"] = credential_type
                existing_token["updated_at"] = now_iso
                tokens[token_id] = existing_token
                self._write_json(self.tokens_file, tokens)
                return {"tid": tid, "token_id": token_id}

            token_id, _raw_secret, token_hash = self.generate_unique_token_pair_locked(existing_token_ids)
            tokens[token_id] = {
                "token_id": token_id,
                "token_hash": token_hash,
                "tid": tid,
                "application_id": application_id,
                "applicant_uid": applicant_uid,
                "applicant_name": applicant_name,
                "credential_type": credential_type,
                "status": status.value,
                "certificate_id": None,
                "integrity_hash": None,
                "verified_at": None,
                "revoked": False,
                "created_at": now_iso,
                "updated_at": now_iso,
            }
            self._write_json(self.tokens_file, tokens)
            return {"tid": tid, "token_id": token_id}

    def save_draft(
        self,
        applicant_uid: str,
        applicant_email: str,
        applicant_name: str,
        date_of_birth: Optional[str],
        gender: Optional[str],
        phone: Optional[str],
        nationality: Optional[str],
        credential_type: str,
        document_number: str,
        consent_given: bool,
        application_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        now_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
        with self._lock:
            records = self._read_json(self.verifications_file, [])
            existing_idx = None
            if application_id:
                existing_idx = next(
                    (
                        i
                        for i, r in enumerate(records)
                        if r.get("application_id") == application_id and r.get("applicant_uid") == applicant_uid
                    ),
                    None,
                )

            masked_num = mask_document_number(document_number)
            doc_hash, doc_salt_version = salted_hash_with_version(document_number)

            if existing_idx is not None:
                rec = records[existing_idx]
                rec.update(
                    {
                        "applicant_name": applicant_name.strip(),
                        "applicant_email": applicant_email,
                        "date_of_birth": date_of_birth,
                        "gender": gender,
                        "phone": phone,
                        "nationality": nationality,
                        "credential_type": credential_type,
                        "document_number_masked": masked_num,
                        "document_number_hash": doc_hash,
                        "document_number_salt_version": doc_salt_version,
                        "consent_given": bool(consent_given),
                        "consent_timestamp": now_iso if consent_given else rec.get("consent_timestamp"),
                        "updated_at": now_iso,
                    }
                )
                records[existing_idx] = rec
                self._write_json(self.verifications_file, records)
                return rec

            new_app_id = f"APP-{uuid.uuid4().hex[:8].upper()}"
            rec = {
                "application_id": new_app_id,
                "case_id": None,
                "tid": None,
                "token_id": None,
                "owner_uid": applicant_uid,
                "applicant_uid": applicant_uid,
                "applicant_email": applicant_email,
                "applicant_name": applicant_name.strip(),
                "date_of_birth": date_of_birth,
                "gender": gender,
                "phone": phone,
                "nationality": nationality,
                "credential_type": credential_type,
                "document_number_masked": masked_num,
                "document_number_hash": doc_hash,
                "document_number_salt_version": doc_salt_version,
                "consent_given": bool(consent_given),
                "consent_timestamp": now_iso if consent_given else None,
                "status": ApplicantVerificationStatus.DRAFT.value,
                "document_verification_status": "Not Uploaded",
                "selfie_liveness_status": "Not Captured",
                "reviewer_status": "Not Submitted",
                "applicant_feedback": None,
                "internal_reviewer_notes": None,
                "reviewed_by": None,
                "ocr_summary": {},
                "consistency_checks": [],
                "forensic_summary": {},
                "document_filename": None,
                "selfie_filename": None,
                "certificate_id": None,
                "certificate_issued_at": None,
                "certificate_hash": None,
                "submitted_at": None,
                "created_at": now_iso,
                "updated_at": now_iso,
                "verified_at": None,
            }
            records.append(rec)
            self._write_json(self.verifications_file, records)
            return rec

    def upsert_record(self, rec: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            records = self._read_json(self.verifications_file, [])
            idx = next(
                (i for i, r in enumerate(records) if r.get("application_id") == rec.get("application_id")),
                None,
            )
            if idx is not None:
                records[idx] = rec
            else:
                records.append(rec)
            self._write_json(self.verifications_file, records)
            return rec

    def get_by_application_id(self, application_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            records = self._read_json(self.verifications_file, [])
            for r in records:
                if r.get("application_id") == application_id:
                    return r
            return None

    def get_by_case_id(self, case_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            records = self._read_json(self.verifications_file, [])
            for r in records:
                if r.get("case_id") == case_id:
                    return r
            return None

    def list_for_applicant(self, applicant_uid: str) -> List[Dict[str, Any]]:
        with self._lock:
            records = self._read_json(self.verifications_file, [])
            mine = [r for r in records if r.get("applicant_uid") == applicant_uid]
            mine.sort(key=lambda x: x.get("updated_at") or x.get("created_at") or "", reverse=True)
            return mine

    def list_for_officer(
        self,
        status_filter: Optional[str] = None,
        include_drafts: bool = False,
    ) -> List[Dict[str, Any]]:
        with self._lock:
            records = self._read_json(self.verifications_file, [])
            items = []
            for r in records:
                if not include_drafts and r.get("status") == ApplicantVerificationStatus.DRAFT.value:
                    continue
                if status_filter and r.get("status") != status_filter:
                    continue
                items.append(r)
            items.sort(key=lambda x: x.get("updated_at") or x.get("created_at") or "", reverse=True)
            return items

    def update_officer_review(
        self,
        application_id: str,
        new_status: ApplicantVerificationStatus,
        reviewer_id: str,
        reviewer_name: str,
        applicant_feedback: Optional[str] = None,
        internal_reviewer_notes: Optional[str] = None,
        audit_block_hash: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        now_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
        with self._lock:
            records = self._read_json(self.verifications_file, [])
            tokens = self._read_json(self.tokens_file, {})
            certs = self._read_json(self.certificates_file, {})

            idx = next(
                (i for i, r in enumerate(records) if r.get("application_id") == application_id),
                None,
            )
            if idx is None:
                return None

            rec = records[idx]
            rec["status"] = new_status.value
            rec["reviewed_by"] = reviewer_id
            if internal_reviewer_notes is not None:
                rec["internal_reviewer_notes"] = internal_reviewer_notes
            if applicant_feedback is not None:
                rec["applicant_feedback"] = applicant_feedback
            rec["updated_at"] = now_iso

            if new_status == ApplicantVerificationStatus.VERIFIED:
                rec["reviewer_status"] = "Approved"
                rec["verified_at"] = now_iso

                # Ensure TID and token exist before issuing certificate
                if not rec.get("tid"):
                    existing_tids = self._collect_existing_tids(records, tokens)
                    rec["tid"] = self.generate_unique_tid_locked(existing_tids)
                if not rec.get("token_id"):
                    token_id, _secret, token_hash = self.generate_unique_token_pair_locked(set(tokens.keys()))
                    rec["token_id"] = token_id
                    tokens[token_id] = {
                        "token_id": token_id,
                        "token_hash": token_hash,
                        "tid": rec["tid"],
                        "application_id": rec["application_id"],
                        "applicant_uid": rec["applicant_uid"],
                        "applicant_name": rec["applicant_name"],
                        "credential_type": rec["credential_type"],
                        "status": new_status.value,
                        "revoked": False,
                        "created_at": now_iso,
                        "updated_at": now_iso,
                    }

                # Issue immutable verification certificate ONLY on authorized officer approval
                existing_cert_id = rec.get("certificate_id")
                existing_cert = certs.get(existing_cert_id) if existing_cert_id else None
                if not existing_cert_id or (existing_cert and existing_cert.get("revoked")):
                    cert_id = self.generate_unique_certificate_id_locked(set(certs.keys()))
                    scope = (
                        f"Identity Verification ({rec['credential_type']}): Document Forensics & OCR Consistency, "
                        f"Biometric Facial Matching & Passive Liveness, Authorized Officer Review"
                    )
                    cert_payload = {
                        "certificate_id": cert_id,
                        "application_id": rec["application_id"],
                        "tid": rec["tid"],
                        "token_id": rec["token_id"],
                        "verified_name": rec["applicant_name"],
                        "credential_type": rec["credential_type"],
                        "verification_result": "VERIFIED",
                        "issued_at": now_iso,
                    }
                    integrity_hash = hashlib.sha256(
                        json.dumps(cert_payload, sort_keys=True).encode("utf-8")
                    ).hexdigest()
                    cert_record = CertificateRecord(
                        certificate_id=cert_id,
                        application_id=rec["application_id"],
                        tid=rec["tid"],
                        token_id=rec["token_id"],
                        applicant_uid=rec["applicant_uid"],
                        verified_name=rec["applicant_name"],
                        credential_type=rec["credential_type"],
                        verification_result="VERIFIED",
                        verification_scope=scope,
                        verified_at=now_iso,
                        issued_at=now_iso,
                        issued_by=f"{reviewer_name} ({reviewer_id})",
                        integrity_hash=integrity_hash,
                        audit_block_hash=audit_block_hash,
                        revoked=False,
                    )
                    certs[cert_id] = cert_record.model_dump()
                    rec["certificate_id"] = cert_id
                    rec["certificate_issued_at"] = now_iso
                    rec["certificate_hash"] = integrity_hash
                    self._write_json(self.certificates_file, certs)
            else:
                if rec.get("certificate_id") and rec["certificate_id"] in certs:
                    cid = rec["certificate_id"]
                    certs[cid]["revoked"] = True
                    certs[cid]["revoked_at"] = now_iso
                    certs[cid]["revoked_by"] = f"{reviewer_name} ({reviewer_id})"
                    certs[cid]["revocation_reason"] = (
                        applicant_feedback
                        or internal_reviewer_notes
                        or f"Application status updated to {new_status.value}"
                    )
                    self._write_json(self.certificates_file, certs)

            if new_status == ApplicantVerificationStatus.REJECTED:
                rec["reviewer_status"] = "Rejected"
            elif new_status == ApplicantVerificationStatus.ACTION_REQUIRED:
                rec["reviewer_status"] = "Additional Information Required"
            elif new_status == ApplicantVerificationStatus.VERIFICATION_IN_PROGRESS:
                rec["reviewer_status"] = "Verification In Progress"
            elif new_status == ApplicantVerificationStatus.UNDER_REVIEW:
                rec["reviewer_status"] = "Under Review"

            # Sync token registry record
            tok_id = rec.get("token_id")
            if tok_id and tok_id in tokens:
                tokens[tok_id]["status"] = new_status.value
                tokens[tok_id]["certificate_id"] = rec.get("certificate_id")
                tokens[tok_id]["integrity_hash"] = rec.get("certificate_hash")
                tokens[tok_id]["verified_at"] = rec.get("verified_at")
                tokens[tok_id]["revoked"] = new_status == ApplicantVerificationStatus.REJECTED
                tokens[tok_id]["updated_at"] = now_iso
                self._write_json(self.tokens_file, tokens)

            records[idx] = rec
            self._write_json(self.verifications_file, records)
            return rec

    def revoke_certificate(
        self,
        application_id: str,
        reviewer_id: str,
        reviewer_name: str,
        reason: str,
        internal_reviewer_notes: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        """Revoke an issued certificate and verification token while preserving auditability."""
        now_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
        with self._lock:
            records = self._read_json(self.verifications_file, [])
            tokens = self._read_json(self.tokens_file, {})
            certs = self._read_json(self.certificates_file, {})

            idx = next(
                (i for i, r in enumerate(records) if r.get("application_id") == application_id),
                None,
            )
            if idx is None:
                return None

            rec = records[idx]
            rec["status"] = ApplicantVerificationStatus.REJECTED.value
            rec["reviewer_status"] = "Certificate Revoked"
            rec["reviewed_by"] = reviewer_id
            rec["applicant_feedback"] = reason
            if internal_reviewer_notes is not None:
                rec["internal_reviewer_notes"] = internal_reviewer_notes
            rec["updated_at"] = now_iso

            cert_id = rec.get("certificate_id")
            if cert_id and cert_id in certs:
                certs[cert_id]["revoked"] = True
                certs[cert_id]["revoked_at"] = now_iso
                certs[cert_id]["revoked_by"] = f"{reviewer_name} ({reviewer_id})"
                certs[cert_id]["revocation_reason"] = reason
                self._write_json(self.certificates_file, certs)

            tok_id = rec.get("token_id")
            if tok_id and tok_id in tokens:
                tokens[tok_id]["status"] = ApplicantVerificationStatus.REJECTED.value
                tokens[tok_id]["revoked"] = True
                tokens[tok_id]["updated_at"] = now_iso
                self._write_json(self.tokens_file, tokens)

            records[idx] = rec
            self._write_json(self.verifications_file, records)
            return rec

    def get_certificate_by_application(self, application_id: str) -> Optional[CertificateRecord]:
        with self._lock:
            certs = self._read_json(self.certificates_file, {})
            matches = [c for c in certs.values() if c.get("application_id") == application_id]
            if not matches:
                return None
            # Prefer active non-revoked certificate if re-issued, else latest
            active = next((c for c in reversed(matches) if not c.get("revoked")), None)
            return CertificateRecord(**(active or matches[-1]))

    def get_certificate_by_id(self, certificate_id: str) -> Optional[CertificateRecord]:
        with self._lock:
            certs = self._read_json(self.certificates_file, {})
            c = certs.get(certificate_id)
            return CertificateRecord(**c) if c else None

    @staticmethod
    def _is_expired(expires_at: Any) -> bool:
        if not expires_at:
            return False
        try:
            if isinstance(expires_at, (int, float)):
                return time.time() > float(expires_at)
            raw = str(expires_at).strip()
            if raw.endswith("Z"):
                raw = raw[:-1] + "+00:00"
            dt = datetime.fromisoformat(raw)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return datetime.now(timezone.utc) > dt
        except Exception:
            return False

    def verify_token_or_tid(
        self, identifier: str, expected_cert_id: Optional[str] = None
    ) -> PublicTokenVerificationResponse:
        """
        Public verification check for QR codes and verification tokens.
        Resolves by token_id (VTOK-...), TID (TID-...), or certificate_id (CERT-...).
        Never exposes private auth tokens, document numbers, raw OCR text, or reviewer internal notes.
        """
        clean = (identifier or "").strip()
        if not clean or not re.fullmatch(r"[A-Za-z0-9_-]{3,128}", clean):
            return PublicTokenVerificationResponse(valid=False, status="Invalid")
        clean_expected_cert = (expected_cert_id or "").strip() or None
        if clean_expected_cert and not re.fullmatch(r"[A-Za-z0-9_-]{3,128}", clean_expected_cert):
            return PublicTokenVerificationResponse(valid=False, status="Invalid")

        with self._lock:
            tokens = self._read_json(self.tokens_file, {})
            certs = self._read_json(self.certificates_file, {})

            matched_tok = tokens.get(clean)
            if not matched_tok:
                # Match by TID or raw secret hash (supporting rotated SECRET_KEY_PREVIOUS)
                hashed_probes = {
                    self._hash_secret(clean, secret_override=k)
                    for k in get_all_secret_keys()
                }
                for tok in tokens.values():
                    if tok.get("tid") == clean or tok.get("token_hash") in hashed_probes:
                        matched_tok = tok
                        break

            if not matched_tok and clean in certs:
                cert = certs[clean]
                matched_tok = tokens.get(cert.get("token_id", ""))
                if not matched_tok:
                    is_revoked = bool(cert.get("revoked", False))
                    is_expired = self._is_expired(cert.get("expires_at"))
                    cert_mismatch = bool(clean_expected_cert and cert.get("certificate_id") != clean_expected_cert)
                    is_verified = (not is_revoked) and (not is_expired) and (not cert_mismatch)
                    status_str = (
                        "Invalid"
                        if cert_mismatch
                        else ("Revoked" if is_revoked else ("Expired" if is_expired else "Verified"))
                    )
                    return PublicTokenVerificationResponse(
                        valid=is_verified,
                        status=status_str,
                        tid=cert.get("tid"),
                        token_id=cert.get("token_id"),
                        certificate_id=cert.get("certificate_id") if is_verified else None,
                        verified_name=cert.get("verified_name") if is_verified else None,
                        credential_type=cert.get("credential_type") if is_verified else None,
                        verification_date=cert.get("issued_at") if is_verified else None,
                        integrity_hash=cert.get("integrity_hash") if is_verified else None,
                        scope=(cert.get("verification_scope") or "Digital Identity Verification")
                        if is_verified
                        else "Certificate is inactive, mismatched, or revoked.",
                    )

            if not matched_tok:
                return PublicTokenVerificationResponse(valid=False, status="Not Found")

            status_val = matched_tok.get("status", "Under Review")
            cert_id = matched_tok.get("certificate_id")
            cert = certs.get(cert_id) if cert_id else None
            if clean_expected_cert and cert_id != clean_expected_cert:
                return PublicTokenVerificationResponse(
                    valid=False,
                    status="Invalid",
                    tid=matched_tok.get("tid"),
                    token_id=matched_tok.get("token_id"),
                    scope="Provided Certificate ID does not match the verification token record.",
                )
            is_revoked = bool(matched_tok.get("revoked", False)) or bool(cert and cert.get("revoked", False))
            is_expired = self._is_expired(matched_tok.get("expires_at")) or self._is_expired(
                cert.get("expires_at") if cert else None
            )
            is_valid = (
                (status_val == ApplicantVerificationStatus.VERIFIED.value)
                and not is_revoked
                and not is_expired
            )
            final_status = "Revoked" if is_revoked else ("Expired" if is_expired else status_val)

            return PublicTokenVerificationResponse(
                valid=is_valid,
                status=final_status,
                tid=matched_tok.get("tid"),
                token_id=matched_tok.get("token_id"),
                certificate_id=cert_id if is_valid else None,
                verified_name=matched_tok.get("applicant_name") if is_valid else None,
                credential_type=matched_tok.get("credential_type") if is_valid else None,
                verification_date=(matched_tok.get("verified_at") or matched_tok.get("updated_at")) if is_valid else None,
                integrity_hash=(matched_tok.get("integrity_hash") or (cert.get("integrity_hash") if cert else None))
                if is_valid
                else None,
                scope=(cert.get("verification_scope") if (is_valid and cert) else "Identity verification pending or inactive"),
            )

    def to_applicant_view(self, rec: Dict[str, Any]) -> ApplicantVerificationPublicView:
        status_val = rec.get("status", ApplicantVerificationStatus.DRAFT.value)
        cert_id = rec.get("certificate_id")
        cert = self.get_certificate_by_application(rec["application_id"]) if status_val == ApplicantVerificationStatus.VERIFIED.value else None
        return ApplicantVerificationPublicView(
            application_id=rec["application_id"],
            case_id=rec.get("case_id"),
            tid=rec.get("tid"),
            token_id=rec.get("token_id"),
            applicant_uid=rec["applicant_uid"],
            applicant_name=rec["applicant_name"],
            applicant_email=rec.get("applicant_email", ""),
            date_of_birth=rec.get("date_of_birth"),
            gender=rec.get("gender"),
            phone=rec.get("phone"),
            nationality=rec.get("nationality"),
            credential_type=rec.get("credential_type", "National ID"),
            document_number_masked=rec.get("document_number_masked", "****"),
            consent_given=bool(rec.get("consent_given", False)),
            consent_timestamp=rec.get("consent_timestamp"),
            status=ApplicantVerificationStatus(status_val),
            document_verification_status=rec.get("document_verification_status", "Not Uploaded"),
            selfie_liveness_status=rec.get("selfie_liveness_status", "Not Captured"),
            reviewer_status=rec.get("reviewer_status", "Pending Review"),
            applicant_feedback=rec.get("applicant_feedback"),
            ocr_summary=rec.get("ocr_summary") or {},
            consistency_checks=rec.get("consistency_checks") or [],
            document_filename=rec.get("document_filename"),
            selfie_filename=rec.get("selfie_filename"),
            certificate_id=cert_id,
            certificate_eligible=(
                status_val == ApplicantVerificationStatus.VERIFIED.value
                and bool(cert_id)
                and bool(cert and not cert.revoked)
            ),
            certificate_issued_at=rec.get("certificate_issued_at"),
            certificate_hash=rec.get("certificate_hash"),
            submitted_at=rec.get("submitted_at"),
            created_at=rec.get("created_at", ""),
            updated_at=rec.get("updated_at", ""),
            verified_at=rec.get("verified_at"),
        )

    def to_officer_view(self, rec: Dict[str, Any]) -> OfficerVerificationView:
        base = self.to_applicant_view(rec).model_dump()
        return OfficerVerificationView(
            **base,
            internal_reviewer_notes=rec.get("internal_reviewer_notes"),
            reviewed_by=rec.get("reviewed_by"),
            forensic_summary=rec.get("forensic_summary") or {},
        )


verification_store = VerificationStore()
