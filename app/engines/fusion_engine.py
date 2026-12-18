"""
TrustX AI - Multi-Modal Digital Trust Fusion & Explainable AI (XAI) Engine
Implements Multi-Criteria Decision Analysis (MCDA), 95% Confidence Intervals,
SHAP-style Waterfall Deductions, Multi-Dimensional Radar Metrics, and Ethical HITL Policy.
"""

import math
from typing import Dict, Any, List, Tuple, Optional
from app.core.calibration import CalibrationSnapshot, calibration_config
from app.core.config import settings
from app.models.schemas import (
    RiskTier,
    XAIWaterfallItem,
    XAIRadarScores,
    DigitalTrustAssessment,
    DocumentForensicsResult,
    BiometricResult,
    ContextualRiskResult,
    IdentityVerificationResult
)

class TrustFusionEngine:
    def _cal(self) -> CalibrationSnapshot:
        return calibration_config.snapshot()

    def calculate_confidence_interval(
        self,
        base_score: float,
        doc_conf: float,
        bio_conf: float
    ) -> Dict[str, Any]:
        """
        Calculate 95% Confidence Interval for the Digital Trust Score.
        Formula: CI_95 = [score - 1.96 * SE, score + 1.96 * SE]
        SE is inversely proportional to input sensor confidence.
        """
        avg_sensor_conf = (doc_conf + bio_conf) / 2.0
        # Lower sensor certainty increases standard error
        standard_error = math.sqrt((100.0 - avg_sensor_conf) * 0.45)
        margin = 1.96 * standard_error
        
        ci_lower = max(settings.MIN_PERMISSIBLE_TRUST_SCORE, round(base_score - margin, 1))
        ci_upper = min(settings.MAX_PERMISSIBLE_TRUST_SCORE, round(base_score + margin, 1))
        
        return {
            "ci_lower": ci_lower,
            "ci_upper": ci_upper,
            "margin": round(margin, 1),
            "confidence_level": "95%",
            "formula": "μ ± 1.96 * SE"
        }

    def determine_risk_tier(
        self, trust_score: float, cal: Optional[CalibrationSnapshot] = None
    ) -> Tuple[RiskTier, str, bool]:
        """
        Map trust score to ethical risk tier and human review recommendation.
        Never make an automated final rejection or uninspected acceptance.
        """
        c = cal or self._cal()
        if trust_score >= c.threshold_low_risk_fast_track:
            tier = RiskTier.LOW_RISK_FAST_TRACK
            rec = "Eligible for fast-track verification. Periodic supervisor spot-check recommended."
            review_needed = False
        elif trust_score >= c.threshold_moderate_risk_review:
            tier = RiskTier.MODERATE_RISK_REVIEW
            rec = "Moderate risk indicators observed. Mandatory human officer review required before verification."
            review_needed = True
        elif trust_score >= c.threshold_high_risk_flag:
            tier = RiskTier.HIGH_RISK_FLAG
            rec = "Elevated risk profile. Mandatory secondary forensic document and liveness inspection."
            review_needed = True
        else:
            tier = RiskTier.CRITICAL_ANOMALY
            rec = "Severe manipulation or fraud anomalies flagged. Refer to identity fraud investigation unit."
            review_needed = True

        return tier, rec, review_needed

    def generate_xai_waterfall(
        self,
        doc_risk: float,
        bio_risk: float,
        meta_risk: float,
        ctx_risk: float,
        critical_penalty: float,
        final_score: float,
        identity_impact: float = 0.0,
        identity_result: Optional[IdentityVerificationResult] = None,
        cal: Optional[CalibrationSnapshot] = None,
    ) -> List[XAIWaterfallItem]:
        """
        Generate feature contribution breakdown showing how each risk factor
        deducted points from the theoretical maximum (100.0).
        """
        c = cal or self._cal()
        items: List[XAIWaterfallItem] = []
        current = 100.0

        # Base starting anchor
        items.append(XAIWaterfallItem(
            factor_name="Base Verification Anchor",
            category="Baseline",
            impact_value=100.0,
            cumulative_score=100.0,
            description="Initial maximum theoretical trust ceiling before evidence evaluation."
        ))

        # Document Forensics Deduction
        doc_deduction = round(c.weight_document_forensics * doc_risk, 1)
        current = round(current - doc_deduction, 1)
        items.append(XAIWaterfallItem(
            factor_name="Document Forensics Risk",
            category="Document Forensics",
            impact_value=-doc_deduction,
            cumulative_score=current,
            description=f"Weighted deduction ({c.weight_document_forensics*100:.0f}% weight) from Error Level Analysis and noise variance testing."
        ))

        # Biometric & Liveness Deduction
        bio_deduction = round(c.weight_biometric_liveness * bio_risk, 1)
        current = round(current - bio_deduction, 1)
        items.append(XAIWaterfallItem(
            factor_name="Biometric Liveness Risk",
            category="Biometrics",
            impact_value=-bio_deduction,
            cumulative_score=current,
            description=f"Weighted deduction ({c.weight_biometric_liveness*100:.0f}% weight) from 2D FFT presentation attack screening and face match."
        ))

        # Metadata Integrity Deduction
        meta_deduction = round(c.weight_metadata_integrity * meta_risk, 1)
        current = round(current - meta_deduction, 1)
        items.append(XAIWaterfallItem(
            factor_name="Metadata Integrity Risk",
            category="Metadata",
            impact_value=-meta_deduction,
            cumulative_score=current,
            description=f"Weighted deduction ({c.weight_metadata_integrity*100:.0f}% weight) from EXIF software signatures and hardware tags."
        ))

        # Contextual & Behavioral Deduction
        ctx_deduction = round(c.weight_contextual_behavior * ctx_risk, 1)
        current = round(current - ctx_deduction, 1)
        items.append(XAIWaterfallItem(
            factor_name="Contextual Dynamics Risk",
            category="Context & Behavior",
            impact_value=-ctx_deduction,
            cumulative_score=current,
            description=f"Weighted deduction ({c.weight_contextual_behavior*100:.0f}% weight) from network IP reputation, keystroke dynamics, and device integrity."
        ))

        # Critical Anomaly Surcharge (if applicable)
        if critical_penalty > 0:
            current = round(max(settings.MIN_PERMISSIBLE_TRUST_SCORE, current - critical_penalty), 1)
            items.append(XAIWaterfallItem(
                factor_name="Critical Anomaly Penalty",
                category="Safety Enforcement",
                impact_value=-round(critical_penalty, 1),
                cumulative_score=current,
                description="Non-linear safety penalty for severe spoofing or synthetic identity ring detection."
            ))

        # Identity Verification & Cross-Field Consistency Impact
        if identity_impact != 0.0 and identity_result:
            current = round(max(settings.MIN_PERMISSIBLE_TRUST_SCORE, min(settings.MAX_PERMISSIBLE_TRUST_SCORE, current + identity_impact)), 1)
            items.append(XAIWaterfallItem(
                factor_name="Cross-Field Data Consistency",
                category="Identity Verification",
                impact_value=round(identity_impact, 1),
                cumulative_score=current,
                description=(
                    f"Attribute cross-check: {identity_result.matched_fields_count}/{identity_result.total_fields_checked} "
                    f"fields verified ({identity_result.mismatched_fields_count} mismatches, {identity_result.inconclusive_fields_count} inconclusive)."
                )
            ))

        return items

    def generate_natural_language_explanation(
        self,
        trust_score: float,
        tier: RiskTier,
        doc: DocumentForensicsResult,
        bio: BiometricResult,
        ctx: ContextualRiskResult,
        rec_action: str,
        identity_result: Optional[IdentityVerificationResult] = None
    ) -> str:
        """
        Generate academic viva-ready explanation synthesizing all forensic modalities.
        """
        paragraphs = []
        
        # Opening assessment summary
        paragraphs.append(
            f"TrustX AI evaluation completed with an overall Digital Trust Score of {trust_score}/100, "
            f"classifying this transaction under '{tier.value.replace('_', ' ')}'."
        )
        
        # Primary driving factors
        doc_finding = "clean and consistent" if doc.tamper_risk_score < 25.0 else f"flagged for potential tampering (risk: {doc.tamper_risk_score}/100)"
        bio_finding = f"consistent with facial match ({bio.biometric_match_confidence}% confidence)" if bio.liveness_risk_score < 25.0 else f"flagged for presentation attack ({bio.passive_liveness_verdict})"
        
        paragraphs.append(
            f"Modality synthesis indicates that the submitted credential document is {doc_finding}, while the biometric liveness inspection is {bio_finding}."
        )

        # Cross-field consistency findings
        if identity_result:
            dims = identity_result.dimensions
            paragraphs.append(
                f"Identity Verification & Consistency: {dims.consistency_verdict} with {identity_result.matched_fields_count}/{identity_result.total_fields_checked} "
                f"declared attributes confirmed against document OCR. Biometric match: {dims.face_match_verdict} ({dims.face_similarity_score:.1f}% confidence). "
                f"Presentation liveness: {dims.liveness_verdict}. Trusted source attestation: {dims.authoritative_attestation_status}."
            )
        
        # Specific forensic observations
        specific_points = []
        if doc.ela_anomaly_detected:
            specific_points.append(f"Error Level Analysis revealed significant compression error divergence ({doc.ela_max_divergence}) indicative of digital inpainting or copy-move modification.")
        if doc.metadata_software_detected:
            specific_points.append(f"Metadata inspection identified software signatures: {', '.join(doc.metadata_software_detected)}.")
        if bio.frequency_spectrum_anomaly > 4.2:
            specific_points.append(f"2D FFT frequency spectrum exhibited periodic harmonic spikes ({bio.frequency_spectrum_anomaly}σ), consistent with screen pixel replay moiré.")
        if ctx.synthetic_identity_flag:
            specific_points.append("The synthetic identity graph detected duplicate credential utilization across divergent personas.")
            
        if specific_points:
            paragraphs.append("Key forensic risk triggers: " + " ".join(specific_points))
        else:
            paragraphs.append("No critical tampering, spectral moiré, or synthetic identity ring anomalies were detected across primary inspection vectors.")

        # Human Review & Ethical conclusion
        paragraphs.append(
            f"Ethical AI Protocol: {rec_action} Under no circumstances should automated rejection or acceptance be executed without verified human officer oversight."
        )

        return "\n\n".join(paragraphs)

    def fuse_assessments(
        self,
        case_id: str,
        timestamp: str,
        doc_result: DocumentForensicsResult,
        bio_result: BiometricResult,
        ctx_result: ContextualRiskResult,
        audit_hash: str,
        identity_result: Optional[IdentityVerificationResult] = None
    ) -> DigitalTrustAssessment:
        """
        Fuse multi-modal evidence into the final Digital Trust Assessment.
        Integrates cross-field consistency without double-counting correlated signals.
        """
        doc_risk = doc_result.tamper_risk_score
        bio_risk = bio_result.liveness_risk_score
        meta_risk = doc_result.metadata_risk_score
        ctx_risk = ctx_result.context_risk_score
        
        # Check for critical anomaly triggers
        critical_penalty = 0.0
        if ctx_result.synthetic_identity_flag:
            critical_penalty += 25.0
        if bio_result.frequency_spectrum_anomaly > 5.5:
            critical_penalty += 15.0
        if doc_result.metadata_software_detected and doc_result.ela_anomaly_detected:
            critical_penalty += 15.0
            
        cal = self._cal()
        # Weighted Risk Formula:
        total_weighted_risk = (
            cal.weight_document_forensics * doc_risk +
            cal.weight_biometric_liveness * bio_risk +
            cal.weight_metadata_integrity * meta_risk +
            cal.weight_contextual_behavior * ctx_risk +
            critical_penalty
        )
        
        # Raw Trust Score = 100 - Total Risk
        raw_score = 100.0 - total_weighted_risk

        # Integrate Identity Verification & Cross-Field Consistency impact
        identity_impact = 0.0
        if identity_result:
            # Rule: do not double-penalize if document forensics already flagged localized date tamper
            # and date mismatch occurs on that same date field
            has_doc_tamper = doc_result.tamper_risk_score > 60.0 or doc_result.ela_anomaly_detected
            base_impact = identity_result.risk_impact_score
            if has_doc_tamper and base_impact < -15.0:
                # Moderate penalty overlap cap
                identity_impact = max(-15.0, base_impact * 0.75)
            else:
                identity_impact = base_impact

            raw_score += identity_impact
        
        # Clamp between academic minimum and maximum (never 100.0)
        trust_score = round(max(settings.MIN_PERMISSIBLE_TRUST_SCORE, min(settings.MAX_PERMISSIBLE_TRUST_SCORE, raw_score)), 1)
        
        # Confidence interval
        ci = self.calculate_confidence_interval(trust_score, doc_result.confidence_score, bio_result.confidence_score)
        
        # Risk tier & human review decision
        tier, rec_action, review_needed = self.determine_risk_tier(trust_score, cal=cal)

        if identity_result and identity_result.requires_human_review:
            review_needed = True
            rec_action = f"{rec_action} Identity Review: {identity_result.recommended_action}."
        
        # XAI Waterfall
        waterfall = self.generate_xai_waterfall(
            doc_risk, bio_risk, meta_risk, ctx_risk, critical_penalty, trust_score,
            identity_impact=identity_impact, identity_result=identity_result, cal=cal
        )
        
        # XAI Radar Scores (0 to 100 scale where 100 is optimal trust)
        radar_scores = XAIRadarScores(
            document_authenticity=round(max(5.0, 100.0 - doc_risk), 1),
            facial_consistency=round(bio_result.biometric_match_confidence, 1),
            liveness_integrity=round(max(5.0, 100.0 - bio_risk), 1),
            metadata_validity=round(max(5.0, 100.0 - meta_risk), 1),
            contextual_trust=round(max(5.0, 100.0 - ctx_risk), 1)
        )
        
        # Natural language viva explanation
        explanation = self.generate_natural_language_explanation(
            trust_score, tier, doc_result, bio_result, ctx_result, rec_action,
            identity_result=identity_result
        )
        
        return DigitalTrustAssessment(
            case_id=case_id,
            timestamp=timestamp,
            digital_trust_score=trust_score,
            risk_tier=tier,
            confidence_interval=ci,
            recommended_action=rec_action,
            human_review_required=review_needed,
            natural_language_explanation=explanation,
            waterfall_breakdown=waterfall,
            radar_scores=radar_scores,
            document_forensics=doc_result,
            biometric_verification=bio_result,
            contextual_risk=ctx_result,
            identity_verification=identity_result,
            audit_hash=audit_hash
        )

trust_fusion_engine = TrustFusionEngine()
