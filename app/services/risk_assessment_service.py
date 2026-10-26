"""
TrustX AI - Risk Assessment & Multi-Factor Synthesis Service
Aggregates independent forensic vectors:
1. Synthetic / AI-generation detection (multi-spectral FFT)
2. Image manipulation & tampering detection (ELA & noise)
3. Provenance & Content Credentials (C2PA & EXIF)
4. Video temporal & frame consistency
5. Identity cross-checks

Synthesizes:
- Primary authenticity category and non-exclusive multi-category flags.
- Calibrated Digital Trust Score (0-100%).
- Risk Tier (LOW_RISK_FAST_TRACK, MODERATE_RISK_REVIEW, HIGH_RISK_FLAG, CRITICAL_ANOMALY).
- TKYC Digital Trust ID (DT-MED-XXXX-XXXX).
- Transparent, explainable findings and ethical disclaimer.
"""

import secrets
from typing import Dict, Any, List, Tuple, Optional
from app.models.schemas import (
    MediaCategory,
    RiskTier,
    AIGenerationResult,
    ManipulationResult,
    ProvenanceResult,
    VideoForensicsResult,
    IdentityCrossCheckResult,
    C2PAStatus
)

LIMITATIONS_DISCLAIMER = (
    "NOTICE: Media authenticity assessments are probabilistic and multi-factor. "
    "Never treat automated scores as 100% conclusive proof or label an entity fraudulent "
    "solely based on algorithmic inference. A genuine photograph can be retouched or compressed, "
    "and absence of C2PA metadata does not prove synthetic origin. "
    "Human trust officer adjudication is required for high-risk or escalated determinations."
)

class RiskAssessmentService:
    @staticmethod
    def generate_dt_id() -> str:
        """Generate official TKYC Digital Trust ID for media."""
        part1 = secrets.token_hex(2).upper()
        part2 = secrets.token_hex(2).upper()
        return f"DT-MED-{part1}-{part2}"

    @staticmethod
    def generate_report_id() -> str:
        """Generate unique media forensics report ID."""
        part1 = secrets.token_hex(2).upper()
        part2 = secrets.token_hex(2).upper()
        return f"REP-MED-{part1}-{part2}"

    def assess_risk(
        self,
        ai_res: AIGenerationResult,
        manip_res: ManipulationResult,
        prov_res: ProvenanceResult,
        video_res: Optional[VideoForensicsResult] = None,
        identity_res: Optional[IdentityCrossCheckResult] = None
    ) -> Tuple[MediaCategory, List[MediaCategory], float, RiskTier, List[str]]:
        """
        Synthesizes multi-factor forensic evidence into calibrated trust metrics.
        Returns: (primary_category, multi_category_flags, trust_score, risk_tier, summary_findings)
        """
        summary_findings: List[str] = []
        multi_flags: List[MediaCategory] = []

        # Extract primary metrics
        ai_score = ai_res.ai_generation_score      # 0 to 100 (higher = synthetic)
        tamper_score = manip_res.tamper_risk_score  # 0 to 100 (higher = manipulated)
        c2pa_status = prov_res.c2pa_status
        has_c2pa = prov_res.has_c2pa_manifest

        # Check video factors if present
        is_video = video_res is not None
        video_consistency = video_res.temporal_consistency_score if is_video else 100.0
        suspicious_video_frames = video_res.suspicious_frame_count if is_video else 0

        # Base trust score begins at 100.0
        trust = 100.0

        # 1. Synthetic penalty
        if ai_score >= 65.0:
            penalty = (ai_score - 40.0) * 0.70
            trust -= penalty
            multi_flags.append(MediaCategory.LIKELY_AI_GENERATED)
            summary_findings.append(f"Synthetic generation signals elevated (estimated probability {ai_score:.1f}%).")
        elif ai_score >= 45.0:
            trust -= 12.0
            summary_findings.append(f"Moderate synthetic ambiguity detected (score {ai_score:.1f}%).")

        # 2. Manipulation penalty
        if tamper_score >= 60.0:
            penalty = (tamper_score - 35.0) * 0.65
            trust -= penalty
            multi_flags.append(MediaCategory.POTENTIALLY_HUMAN_EDITED)
            summary_findings.append(f"Tampering / compression divergence detected (risk index {tamper_score:.1f}%).")
        elif tamper_score >= 40.0:
            trust -= 8.0

        # 3. Hybrid AI-Edited / Retouched check
        if (ai_score >= 45.0 and tamper_score >= 45.0) or (ai_score >= 60.0 and tamper_score >= 40.0):
            if MediaCategory.POTENTIALLY_AI_EDITED not in multi_flags:
                multi_flags.append(MediaCategory.POTENTIALLY_AI_EDITED)
            summary_findings.append("Asset exhibits combined indicators of localized editing and generative synthesis.")

        # 4. Provenance / C2PA & EXIF impact
        if has_c2pa and c2pa_status == C2PAStatus.VALID:
            trust = min(100.0, trust + 10.0)
            summary_findings.append("Cryptographically verified C2PA Content Credentials provide origin assurance.")
        elif c2pa_status == C2PAStatus.INVALID:
            trust -= 20.0
            summary_findings.append("C2PA Content Credentials signature validation failed or was tampered.")

        # Check metadata editing tools
        if prov_res.metadata_anomalies:
            trust -= 10.0
            summary_findings.append("Known image editing software identified in asset metadata.")

        # 5. Video temporal consistency impact
        if is_video:
            if video_consistency < 60.0 or suspicious_video_frames >= 4:
                trust -= 20.0
                summary_findings.append(f"Video exhibits temporal discontinuities ({suspicious_video_frames} suspicious frames).")
            else:
                summary_findings.append(f"Video temporal continuity verified ({video_consistency:.1f}/100).")

        # 6. Identity crosscheck impact
        if identity_res and identity_res.crosscheck_status == "SUSPICIOUS":
            trust -= 25.0
            summary_findings.append("Cross-check mismatch between media portrait and applicant identity record.")

        # Bound trust score
        trust_score = round(min(98.0, max(5.0, trust)), 1)

        # Camera-captured check
        if ai_score < 40.0 and tamper_score < 40.0:
            multi_flags.append(MediaCategory.LIKELY_CAMERA_CAPTURED)
            summary_findings.append("Sensor frequency decay and compression characteristics match authentic camera optics.")

        # Determine primary category
        if ai_score >= 65.0 and tamper_score >= 60.0:
            primary_category = MediaCategory.POTENTIALLY_AI_EDITED
        elif ai_score >= 65.0:
            primary_category = MediaCategory.LIKELY_AI_GENERATED
        elif tamper_score >= 60.0:
            primary_category = MediaCategory.POTENTIALLY_HUMAN_EDITED
        elif ai_score < 40.0 and tamper_score < 40.0:
            primary_category = MediaCategory.LIKELY_CAMERA_CAPTURED
        else:
            primary_category = MediaCategory.INCONCLUSIVE_MANUAL_REVIEW
            multi_flags.append(MediaCategory.INCONCLUSIVE_MANUAL_REVIEW)

        # Risk Tier
        if trust_score >= 80.0:
            risk_tier = RiskTier.LOW_RISK_FAST_TRACK
        elif trust_score >= 60.0:
            risk_tier = RiskTier.MODERATE_RISK_REVIEW
        elif trust_score >= 40.0:
            risk_tier = RiskTier.HIGH_RISK_FLAG
        else:
            risk_tier = RiskTier.CRITICAL_ANOMALY

        return primary_category, multi_flags, trust_score, risk_tier, summary_findings

risk_assessment_service = RiskAssessmentService()
