"""
TrustX AI - Pydantic Data Models & Schemas
Enforces strict typing, auditability, explainability, and ethical identity assessment constraints.
"""

from enum import Enum
from typing import List, Dict, Optional, Any
from pydantic import BaseModel, Field

class RiskTier(str, Enum):
    LOW_RISK_FAST_TRACK = "LOW_RISK_FAST_TRACK"
    MODERATE_RISK_REVIEW = "MODERATE_RISK_REVIEW"
    HIGH_RISK_FLAG = "HIGH_RISK_FLAG"
    CRITICAL_ANOMALY = "CRITICAL_ANOMALY"

class ReviewAction(str, Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    ESCALATED = "ESCALATED"
    REQUEST_ADDITIONAL_EVIDENCE = "REQUEST_ADDITIONAL_EVIDENCE"

class DocumentForensicsResult(BaseModel):
    tamper_risk_score: float = Field(..., description="Tamper risk index from 0.0 (clean) to 100.0 (high tampering probability)")
    ela_anomaly_detected: bool = Field(..., description="Whether Error Level Analysis detected high compression divergence")
    ela_max_divergence: float = Field(..., description="Max local compression error variance in ELA map")
    noise_inconsistency_score: float = Field(..., description="Laplacian noise variance inconsistency index across image blocks")
    metadata_risk_score: float = Field(..., description="Metadata anomaly risk score based on missing tags or editing software")
    metadata_software_detected: List[str] = Field(default_factory=list, description="Editing software signatures detected in EXIF")
    compression_resave_detected: bool = Field(..., description="Multi-generational JPEG quantization signature detected")
    text_boundary_anomaly: bool = Field(..., description="Inconsistent edge gradient or text font alignment detected")
    findings: List[str] = Field(default_factory=list, description="Detailed forensic observation bullet points")
    ela_heatmap_base64: Optional[str] = Field(None, description="Base64 encoded PNG of the Error Level Analysis heatmap")
    confidence_score: float = Field(..., description="Model confidence in the forensic assessment (0-100%)")

class BiometricResult(BaseModel):
    biometric_match_confidence: float = Field(..., description="Confidence of face match between document avatar and selfie (0-100%)")
    liveness_risk_score: float = Field(..., description="Risk that biometric submission is a spoof attack (0-100%)")
    passive_liveness_verdict: str = Field(..., description="Qualitative liveness finding: Live Evidence, Screen Replay, Print Attack, etc.")
    frequency_spectrum_anomaly: float = Field(..., description="2D FFT high/mid frequency energy ratio anomaly")
    specular_glare_score: float = Field(..., description="Screen reflection / unnatural specular glare anomaly score")
    facial_boundary_blur_score: float = Field(..., description="Softened boundary / GAN deepfake edge blending index")
    cosine_similarity: float = Field(..., description="Normalized cosine similarity between facial embeddings")
    findings: List[str] = Field(default_factory=list, description="Detailed biometric observation bullet points")
    confidence_score: float = Field(..., description="Model certainty in the biometric assessment (0-100%)")

class ContextualRiskResult(BaseModel):
    context_risk_score: float = Field(..., description="Overall contextual & behavioral risk score (0-100%)")
    ip_risk_score: float = Field(..., description="IP reputation / Tor / Proxy / Geo risk score")
    device_integrity_score: float = Field(..., description="Device fingerprint consistency score (100 = clean, 0 = suspicious)")
    keystroke_anomaly_detected: bool = Field(..., description="Whether keystroke timing variance resembles automated bot submission")
    paste_anomaly_detected: bool = Field(..., description="Whether identity credential fields were pasted without natural input")
    submission_speed_risk: float = Field(..., description="Form completion velocity anomaly score")
    synthetic_identity_flag: bool = Field(..., description="Whether identical biometric or credential data was seen across multiple personas")
    findings: List[str] = Field(default_factory=list, description="Contextual observation bullet points")

class XAIWaterfallItem(BaseModel):
    factor_name: str
    category: str
    impact_value: float  # e.g., -12.4
    cumulative_score: float
    description: str

class XAIRadarScores(BaseModel):
    document_authenticity: float
    facial_consistency: float
    liveness_integrity: float
    metadata_validity: float
    contextual_trust: float

class DigitalTrustAssessment(BaseModel):
    case_id: str
    timestamp: str
    digital_trust_score: float = Field(..., description="Overall Digital Trust Score (0.0 to 98.5)")
    risk_tier: RiskTier
    confidence_interval: Dict[str, Any]
    recommended_action: str
    human_review_required: bool
    natural_language_explanation: str
    waterfall_breakdown: List[XAIWaterfallItem]
    radar_scores: XAIRadarScores
    document_forensics: DocumentForensicsResult
    biometric_verification: BiometricResult
    contextual_risk: ContextualRiskResult
    audit_hash: str
    disclaimer: str = (
        "AI-Assisted Assessment Notice: This evaluation is probabilistic evidence of digital trust and "
        "potential manipulation. It does not constitute 100% certainty. In accordance with ethical AI "
        "standards, high-stakes decisions require qualified human officer verification."
    )

class ReviewDecisionRequest(BaseModel):
    decision: ReviewAction
    reviewer_id: str
    reviewer_notes: str
    override_reason: Optional[str] = None

class CaseRecord(BaseModel):
    case_id: str
    created_at: str
    applicant_name: str
    credential_type: str
    status: ReviewAction
    assessment: DigitalTrustAssessment
    reviewer_id: Optional[str] = None
    reviewer_notes: Optional[str] = None
    decision_timestamp: Optional[str] = None
    document_image_url: Optional[str] = None
    selfie_image_url: Optional[str] = None

class AuditBlock(BaseModel):
    index: int
    timestamp: float
    iso_time: str
    event_type: str
    case_id: str
    payload_hash: str
    previous_hash: str
    nonce: str
    block_hash: str
    details: Dict[str, Any]

class SyntheticPersona(BaseModel):
    persona_id: str
    name: str
    doc_type: str
    scenario_title: str
    scenario_description: str
    intended_risk_tier: RiskTier
    expected_findings: List[str]
    doc_image_file: str
    selfie_image_file: str
    ip_address: str
    user_agent: str
    simulated_keystroke_jitter: float
    is_pasted: bool
