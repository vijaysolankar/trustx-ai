"""
TrustX AI - Media Audit Logging Service
Commits media forensics analyses, risk assessments, and human officer review decisions
into the immutable SHA-256 chained transaction log.
"""

from typing import Dict, Any, Tuple
from app.engines.audit_chain import audit_chain

class AuditLoggingService:
    @staticmethod
    def record_media_analysis(
        report_id: str,
        dt_id: str,
        filename: str,
        media_type: str,
        primary_category: str,
        trust_score: float,
        sha256_hash: str,
        owner_uid: str = None,
    ) -> Tuple[int, str]:
        """Records initial automated forensic analysis in the cryptographic ledger."""
        payload = {
            "report_id": report_id,
            "dt_id": dt_id,
            "filename": filename,
            "media_type": media_type,
            "primary_category": primary_category,
            "trust_score": trust_score,
            "asset_sha256": sha256_hash,
            **({"owner_uid": owner_uid} if owner_uid else {}),
        }
        details = {
            "engine": "TrustX Media Authenticity & Forensics Engine",
            "action": "AUTOMATED_FORENSIC_ANALYSIS",
            **({"owner_uid": owner_uid} if owner_uid else {}),
        }
        block = audit_chain.record_event(
            event_type="MEDIA_FORENSIC_ANALYSIS",
            case_id=report_id,
            payload=payload,
            details=details
        )
        return block.index, block.block_hash

    @staticmethod
    def record_officer_review(
        report_id: str,
        dt_id: str,
        review_action: str,
        reviewer_name: str,
        notes: str
    ) -> Tuple[int, str]:
        """Records human trust officer adjudication decision in the ledger."""
        payload = {
            "report_id": report_id,
            "dt_id": dt_id,
            "action": review_action,
            "reviewer": reviewer_name,
            "notes": notes
        }
        details = {
            "engine": "TrustX Adjudication Workstation",
            "action": "OFFICER_REVIEW_DECISION"
        }
        block = audit_chain.record_event(
            event_type="MEDIA_OFFICER_REVIEW",
            case_id=report_id,
            payload=payload,
            details=details
        )
        return block.index, block.block_hash

audit_logging_service = AuditLoggingService()
