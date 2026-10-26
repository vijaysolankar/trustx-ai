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
    C2PAStatus,
    ForensicDimensions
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

    def synthesize_dimensions_and_status(
        self,
        visual_category: str,
        document_summary: str,
        ai_res: AIGenerationResult,
        manip_res: ManipulationResult,
        prov_res: ProvenanceResult,
        trust_score: float,
        video_res: Optional[VideoForensicsResult] = None
    ) -> Tuple[ForensicDimensions, str, List[str]]:
        """
        Formulates the 5 distinct result dimensions and defensible outcome determination.
        """
        # 1. Content understanding
        content_desc = f"Visual classification identifies asset as: {visual_category}. {document_summary}"

        # 2. Forensic integrity
        if manip_res.verdict == "CLEAN" and not manip_res.ela_anomaly_detected:
            forensic_desc = "No structural tampering detected. Error Level Analysis (ELA) shows uniform compression quantization across the asset with consistent sensor noise."
        elif manip_res.copy_move_clones_detected:
            forensic_desc = f"Localized cloning detected: {manip_res.cloned_regions_count} duplicate feature clusters identified across the asset."
        else:
            forensic_desc = f"Potential manipulation indicators detected. Compression divergence index ({manip_res.ela_max_divergence:.1f}) and noise inconsistency ({manip_res.noise_inconsistency_score:.1f}/100) indicate regional post-processing."

        # 3. AI-generation assessment
        if ai_res.verdict == "LIKELY_SYNTHETIC":
            ai_desc = f"Multi-spectral 2D-FFT frequency analysis detected abnormal power spectrum decay ({ai_res.high_freq_decay_rate:.2f}) and lattice grid harmonics characteristic of diffusion / GAN synthesis (score: {ai_res.ai_generation_score:.1f}%)."
        elif ai_res.verdict == "LIKELY_ORGANIC":
            ai_desc = f"Multi-spectral 2D-FFT frequency spectrum conforms to organic camera sensor optics (score: {ai_res.ai_generation_score:.1f}%). No periodic generative lattice artifacts detected."
        else:
            ai_desc = f"Spectral frequency characteristics fall in intermediate range ({ai_res.ai_generation_score:.1f}%); multi-factor corroboration required."

        # 4. Source verification
        if prov_res.has_c2pa_manifest and prov_res.c2pa_status == C2PAStatus.VALID:
            source_desc = "Verified cryptographic C2PA Content Credentials manifest signed by trusted issuing platform."
        else:
            source_desc = "No cryptographically signed source manifest or external registry verification attached to this file. Authentic origin cannot be confirmed without trusted registry check."

        # 5. Review decision
        if trust_score >= 80.0:
            review_desc = "Evidence is sufficient for standard verification. Low risk profile established across tested dimensions."
        elif trust_score >= 60.0:
            review_desc = "Moderate risk tier; manual review recommended to confirm specific document fields and layout integrity."
        else:
            review_desc = "High risk anomaly detected; human officer review required prior to final adjudication determination."

        dimensions = ForensicDimensions(
            content_understanding=content_desc,
            forensic_integrity=forensic_desc,
            ai_generation_assessment=ai_desc,
            source_verification=source_desc,
            review_decision=review_desc
        )

        # Defensible status
        if ai_res.verdict == "LIKELY_SYNTHETIC":
            defensible_status = "AI-generation indicators detected"
            recommended_steps = [
                "Escalate to forensic specialist for synthetic origin inspection.",
                "Request original raw camera image or alternate physical credential."
            ]
        elif manip_res.verdict in ["POTENTIALLY_MANIPULATED", "LOCALIZED_EDITS_DETECTED"]:
            defensible_status = "Potential manipulation indicators detected"
            recommended_steps = [
                "Inspect Error Level Analysis (ELA) heatmap for regional splicing.",
                "Verify consistency of extracted document numbers against official registry."
            ]
        elif trust_score >= 80.0:
            defensible_status = "No significant anomalies detected"
            recommended_steps = [
                "Asset passed automated checks with low risk profile.",
                "Proceed with standard business process or optional verification queue archive."
            ]
        elif trust_score < 50.0:
            defensible_status = "Human review recommended"
            recommended_steps = [
                "Conduct manual officer review.",
                "Request high-resolution re-capture with clear lighting and zero glare."
            ]
        else:
            defensible_status = "Mixed or inconclusive evidence"
            recommended_steps = [
                "Corroborate visual findings with secondary document evidence.",
                "Cross-examine extracted OCR metadata with applicant records."
            ]

        return dimensions, defensible_status, recommended_steps

risk_assessment_service = RiskAssessmentService()
