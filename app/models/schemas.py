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
    copy_move_detected: Optional[bool] = Field(default=False, description="Whether duplicate block cloning was detected")
    ai_generation_score: Optional[float] = Field(default=None, description="2D-FFT synthetic power spectrum anomaly score")
    is_ai_generated_suspect: Optional[bool] = Field(default=False, description="Whether document exhibits generative AI artifacts")
    checks_run: List[str] = Field(default_factory=list, description="List of forensic checks executed")
    checks_skipped: List[str] = Field(default_factory=list, description="List of forensic checks skipped")
    model_name: Optional[str] = Field(default="TrustX-DocForensics-v3.1", description="Forensic model identifier")
    model_version: Optional[str] = Field(default="3.1.0", description="Forensic model release version")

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
    biometric_match_status: Optional[str] = Field(default="PASSED", description="Biometric status: PASSED, FAILED, INCONCLUSIVE")
    liveness_status: Optional[str] = Field(default="PASSED", description="Liveness status: PASSED, FAILED, INCONCLUSIVE")
    is_poor_quality: Optional[bool] = Field(default=False, description="Whether degraded input sharpness prevents conclusive comparison")
    checks_run: List[str] = Field(default_factory=list, description="List of biometric checks executed")
    checks_skipped: List[str] = Field(default_factory=list, description="List of biometric checks skipped")
    model_name: Optional[str] = Field(default="TrustX-BiometricEngine-v4.2", description="Biometric model identifier")
    model_version: Optional[str] = Field(default="4.2.0", description="Biometric model release version")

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

# ==================== IDENTITY VERIFICATION & CROSS-FIELD CONSISTENCY SCHEMAS ====================

class FieldMatchStatus(str, Enum):
    MATCH = "MATCH"
    MISMATCH = "MISMATCH"
    MISSING = "MISSING"
    INCONCLUSIVE = "INCONCLUSIVE"

class FieldDiscrepancyType(str, Enum):
    NONE = "NONE"
    EXACT_MATCH = "EXACT_MATCH"
    NORMALIZED_EQUIVALENT = "NORMALIZED_EQUIVALENT"
    MINOR_TYPO_OR_TRANSLITERATION = "MINOR_TYPO_OR_TRANSLITERATION"
    CRITICAL_VALUE_MISMATCH = "CRITICAL_VALUE_MISMATCH"
    DATE_FORMAT_VARIATION = "DATE_FORMAT_VARIATION"
    UNREADABLE_OR_OCCLUDED = "UNREADABLE_OR_OCCLUDED"
    PARTIAL_TOKEN_MATCH = "PARTIAL_TOKEN_MATCH"

class FieldVerificationItem(BaseModel):
    field_name: str
    expected_value: str
    observed_value: Optional[str] = None
    normalized_expected: Optional[str] = None
    normalized_observed: Optional[str] = None
    match_status: FieldMatchStatus
    similarity_score: float = Field(..., ge=0.0, le=1.0)
    discrepancy_type: FieldDiscrepancyType
    evidence_source: str
    explanation: str
    confidence: float = Field(..., ge=0.0, le=1.0)

class CrossDocumentContradiction(BaseModel):
    field_name: str
    source_a: str
    value_a: str
    source_b: str
    value_b: str
    contradiction_severity: str  # "CRITICAL" | "MODERATE" | "LOW"
    detail: str

class VerificationDimensions(BaseModel):
    """
    Explicitly distinguishes separate dimensions of digital trust:
    1. Face Similarity (Biometric match confidence)
    2. Liveness Integrity (Presentation attack / spoof defense)
    3. Document Authenticity (Physical / image manipulation forensics)
    4. Cross-Field Consistency (Agreement between claim & OCR)
    5. Authoritative Attestation (Official government trust anchor verification)
    """
    face_similarity_score: float = Field(..., description="Cosine similarity confidence between selfie & ID portrait (0-100%)")
    face_match_verdict: str
    
    liveness_integrity_score: float = Field(..., description="Probability subject is a live human presentation (0-100%)")
    liveness_verdict: str
    
    document_authenticity_score: float = Field(..., description="Forensic integrity score without tampering (0-100%)")
    document_forensic_verdict: str
    
    cross_field_consistency_score: float = Field(..., description="Agreement rate between user claims and document text (0-100%)")
    consistency_verdict: str
    
    authoritative_attestation_present: bool = Field(..., description="Whether certified by authorized trust authority (e.g. DigiLocker)")
    authoritative_attestation_status: str

class IdentityVerificationResult(BaseModel):
    verification_id: str
    dt_id: Optional[str] = Field(None, description="TKYC Digital Trust ID (DT ID)")
    case_id: str
    timestamp: str
    consent_recorded: bool
    consent_timestamp: Optional[str] = None
    
    # Separation of Dimensions
    dimensions: VerificationDimensions
    
    # Field-level consistency checks
    field_results: List[FieldVerificationItem]
    overall_field_match_rate: float
    total_fields_checked: int
    matched_fields_count: int
    mismatched_fields_count: int
    missing_fields_count: int
    inconclusive_fields_count: int
    
    # Cross-document contradictions & provenance
    contradictions: List[CrossDocumentContradiction] = Field(default_factory=list)
    field_provenance: Dict[str, str] = Field(default_factory=dict)
    
    # Image Quality metrics
    image_quality: Dict[str, Any]
    
    # Explainable Risk Integration
    risk_impact_score: float = Field(..., description="Impact points applied to fusion trust score")
    risk_findings: List[str]
    
    # Human Review Workflow
    requires_human_review: bool
    review_reasons: List[str]
    recommended_action: str
    
    # Compliance & Limitations Notice
    limitations_disclaimer: str = (
        "Identity verification notice: Cross-field consistency and facial comparison are probabilistic "
        "decision-support indicators. OCR and AI forensic scores alone do not constitute government legal certification "
        "of official identity. Formal legal attestation requires authorized trust anchor verification (e.g., DigiLocker)."
    )
    model_version: str = "TrustX-IDVerify-v2.5"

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
    identity_verification: Optional[IdentityVerificationResult] = None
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
    dt_id: Optional[str] = Field(None, description="TKYC Digital Trust ID (DT ID)")
    created_at: str
    applicant_name: str
    credential_type: str
    status: ReviewAction
    assessment: DigitalTrustAssessment
    identity_verification: Optional[IdentityVerificationResult] = None
    reviewer_id: Optional[str] = None
    reviewer_notes: Optional[str] = None
    decision_timestamp: Optional[str] = None
    document_image_url: Optional[str] = None
    selfie_image_url: Optional[str] = None
    owner_uid: Optional[str] = None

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
    salt_version: Optional[str] = None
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

class DashboardTrendPoint(BaseModel):
    date: str
    trustScore: float
    verifiedCount: int
    anomalyCount: int

class DashboardModuleStatus(BaseModel):
    id: str
    name: str
    category: str
    status: str  # 'Online' | 'Experimental' | 'Standby' | 'Offline'
    latency: str
    accuracy: str
    description: str
    version: str
    engineName: str
    is_verified: bool = True

class DashboardSummaryResponse(BaseModel):
    total_cases: int
    pending_cases: int
    verified_cases: int
    flagged_cases: int
    average_trust_score: float
    trend_series: List[DashboardTrendPoint]
    modules: List[DashboardModuleStatus]
    audit_blocks_count: int
    is_audit_chain_valid: bool
    app_version: str
    environment: str

class DigiLockerSimulateRequest(BaseModel):
    applicant_name: str
    credential_type: str = "Aadhaar Card (UIDAI)"
    document_number: str
    consent_given: bool = True
    simulate_outcome: str = "success"  # "success" | "mismatch" | "invalid"

class DigiLockerSimulateResponse(BaseModel):
    is_demo_mode: bool = True
    disclaimer: str
    verification_status: str
    credential_type: str
    document_number: str
    authority: str
    signature_valid: bool
    returned_fields: Dict[str, Any]
    audit_block_hash: str
    timestamp: str

class ConfigUpdateRequest(BaseModel):
    weights: Optional[Dict[str, float]] = None
    thresholds: Optional[Dict[str, float]] = None
    hitl_policy: Optional[Dict[str, Any]] = None

class ReportGenerateRequest(BaseModel):
    title: str
    report_type: str = "COMPLIANCE_AUDIT"
    period: str = "Last 30 Days"
    format: str = "JSON"  # "JSON" | "SUMMARY"
    status_filter: Optional[str] = "ALL"

# ==================== AUTHENTICATION SCHEMAS ====================

class UserRegisterRequest(BaseModel):
    email: str
    password: str
    full_name: str
    role: Optional[str] = "Applicant"
    terms_accepted: bool = False

class UserLoginRequest(BaseModel):
    email: str
    password: str
    remember_me: Optional[bool] = False

class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    badge_id: str
    department: str
    created_at: str
    is_active: bool = True
    last_login: Optional[str] = None
    tid: Optional[str] = None

class FirebaseSyncRequest(BaseModel):
    full_name: Optional[str] = None
    role: Optional[str] = "Applicant"

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    refresh_token: Optional[str] = None
    expires_in: int = 3600
    user: UserResponse

class RefreshTokenRequest(BaseModel):
    refresh_token: str

class ForgotPasswordRequest(BaseModel):
    email: str

class ForgotPasswordResponse(BaseModel):
    message: str
    reset_token: Optional[str] = None
    delivery_method: str = "simulation_sandbox"

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str
    confirm_password: str

class ResetPasswordResponse(BaseModel):
    message: str
    success: bool

# ==================== DOCUMENT FORENSICS & AUTHENTICITY SCHEMAS ====================

class AuthenticityCategory(str, Enum):
    VERIFIED_BY_TRUSTED_SOURCE = "Verified by Trusted Source"
    NO_SIGNIFICANT_ANOMALIES = "No Significant Anomalies Detected"
    POTENTIALLY_MANIPULATED = "Potentially Manipulated"
    POTENTIALLY_AI_GENERATED = "Potentially AI-Generated"
    NEEDS_HUMAN_REVIEW = "Needs Human Review"
    UNABLE_TO_DETERMINE = "Unable to Determine"

class DocumentAnalysisFinding(BaseModel):
    title: str
    severity: str  # "info" | "warning" | "critical" | "success"
    description: str
    evidence: str

class DocumentAnalysisResponse(BaseModel):
    document_id: str
    dt_id: Optional[str] = Field(None, description="TKYC Digital Trust ID (DT ID)")
    case_id: str
    filename: str
    file_type: str
    file_size_bytes: int
    category: AuthenticityCategory
    authenticity_score: float
    tamper_risk_score: float
    ai_generation_probability: float
    is_ai_generated_suspect: bool
    is_tampered_suspect: bool
    structure_findings: Dict[str, Any]
    image_forensics: Dict[str, Any]
    ocr_findings: Dict[str, Any]
    document_understanding: Optional[Dict[str, Any]] = None
    source_verification: Dict[str, Any]
    findings: List[DocumentAnalysisFinding]
    ela_heatmap_base64: Optional[str] = None
    preview_image_base64: Optional[str] = None
    recommended_action: str
    limitations_disclaimer: str
    model_version: str
    analyzed_at: str
    owner_uid: Optional[str] = None

class CrossFieldVerifyRequest(BaseModel):
    applicant_name: str
    date_of_birth: Optional[str] = None
    credential_type: str = "National ID"
    document_number: str
    gender: Optional[str] = None
    nationality: Optional[str] = None
    consent_given: bool = True
    digilocker_document_number: Optional[str] = None

class CrossFieldVerifyResponse(BaseModel):
    success: bool
    verification: IdentityVerificationResult

# ==================== MEDIA AUTHENTICITY & FORENSICS SCHEMAS ====================

class MediaCategory(str, Enum):
    LIKELY_CAMERA_CAPTURED = "Likely Camera-Captured / Original"
    LIKELY_AI_GENERATED = "Likely AI-Generated / Synthetic"
    POTENTIALLY_HUMAN_EDITED = "Potentially Human-Edited / Manipulated"
    POTENTIALLY_AI_EDITED = "Potentially AI-Edited / Hybrid"
    INCONCLUSIVE_MANUAL_REVIEW = "Inconclusive / Requires Manual Review"

class C2PAStatus(str, Enum):
    VALID = "VALID"
    INVALID = "INVALID"
    NOT_FOUND = "NOT_FOUND"
    UNSUPPORTED = "UNSUPPORTED"

class MediaJobStatus(str, Enum):
    QUEUED = "QUEUED"
    PROCESSING = "PROCESSING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"

class AIGenerationResult(BaseModel):
    model_name: str = Field(default="TrustX-SpectralResNet-v1.2", description="Documented model architecture provenance")
    model_version: str = Field(default="1.2.0", description="Model version")
    ai_generation_score: float = Field(..., ge=0.0, le=100.0, description="Estimated synthetic probability (0-100%)")
    verdict: str = Field(..., description="LIKELY_SYNTHETIC, LIKELY_ORGANIC, or AMBIGUOUS")
    spectral_entropy: float = Field(..., description="Azimuthal spectral entropy in Fourier transform domain")
    high_freq_decay_rate: float = Field(..., description="Power spectrum radial decay gradient (1/f^alpha)")
    checkerboard_artifact_score: float = Field(..., description="Transposed convolution checkerboard artifact score")
    gan_grid_anomaly: float = Field(..., description="GAN deconvolution lattice periodicity anomaly index")
    findings: List[str] = Field(default_factory=list, description="Forensic AI generation observations")
    calibration_info: Dict[str, Any] = Field(default_factory=dict, description="Calibrated thresholds, false-positive target, and benchmark reference")
    status: str = Field(default="AVAILABLE", description="Model inference status: AVAILABLE, UNAVAILABLE, INCONCLUSIVE")

class ManipulationResult(BaseModel):
    tamper_risk_score: float = Field(..., ge=0.0, le=100.0, description="Overall manipulation risk index (0-100%)")
    verdict: str = Field(..., description="CLEAN, POTENTIALLY_MANIPULATED, or LOCALIZED_EDITS_DETECTED")
    ela_max_divergence: float = Field(..., description="Max local compression error variance in ELA map")
    ela_anomaly_detected: bool = Field(..., description="Whether ELA detected abnormal compression disparity")
    noise_inconsistency_score: float = Field(..., description="Sensor noise variance disparity across image regions")
    splicing_detected: bool = Field(..., description="Whether boundary gradient discontinuity suggests spliced elements")
    copy_move_clones_detected: bool = Field(..., description="Whether duplicate or cloned feature blocks were detected")
    cloned_regions_count: int = Field(default=0, description="Number of suspected cloned block clusters")
    findings: List[str] = Field(default_factory=list, description="Forensic manipulation observations")
    ela_heatmap_base64: Optional[str] = Field(None, description="Base64 PNG visualization of Error Level Analysis")
    heatmap_description: str = Field(
        default="Error Level Analysis visualization of compression rate variance. Highlighted areas indicate distinct quantization tables or resaved edits. This is algorithmic supporting evidence, not definitive proof of tampering."
    )

class ProvenanceResult(BaseModel):
    c2pa_status: C2PAStatus = Field(default=C2PAStatus.NOT_FOUND, description="C2PA manifest verification status")
    has_c2pa_manifest: bool = Field(default=False, description="Whether C2PA Content Credentials were found")
    manifest_title: Optional[str] = Field(None, description="Title or label declared in C2PA manifest")
    claim_generator: Optional[str] = Field(None, description="Software or camera that signed the manifest")
    issuer: Optional[str] = Field(None, description="Signing certificate authority or issuer")
    assertions: List[Dict[str, Any]] = Field(default_factory=list, description="Declared assertions in Content Credentials")
    ai_declarations: List[str] = Field(default_factory=list, description="Generative AI creation or editing declarations")
    exif_metadata: Dict[str, Any] = Field(default_factory=dict, description="Extracted EXIF tags")
    camera_make: Optional[str] = Field(None, description="Camera manufacturer if present")
    camera_model: Optional[str] = Field(None, description="Camera model if present")
    software: Optional[str] = Field(None, description="Editing or processing software declared in metadata")
    capture_timestamp: Optional[str] = Field(None, description="EXIF capture timestamp")
    gps_coordinates_present: bool = Field(default=False, description="Whether GPS location metadata is recorded")
    sha256_hash: str = Field(..., description="Cryptographic SHA-256 hash of media asset")
    md5_hash: str = Field(..., description="MD5 hash of media asset")
    metadata_anomalies: List[str] = Field(default_factory=list, description="Inconsistencies or unusual metadata patterns detected")
    findings: List[str] = Field(default_factory=list, description="Provenance and metadata observations")

class VideoFrameSample(BaseModel):
    frame_index: int
    timestamp_sec: float
    ai_generation_score: float
    tamper_score: float
    facial_boundary_blur: Optional[float] = None
    is_suspicious: bool = False
    thumbnail_base64: Optional[str] = None
    reasons: List[str] = Field(default_factory=list)

class VideoForensicsResult(BaseModel):
    is_video: bool = True
    duration_seconds: float = Field(..., description="Total duration of the video in seconds")
    fps: float = Field(..., description="Frames per second")
    total_frames: int = Field(..., description="Total frame count in video")
    resolution: str = Field(..., description="Video resolution, e.g. 1920x1080")
    codec: str = Field(..., description="Video stream compression codec")
    has_audio: bool = Field(default=False, description="Whether video contains an audio stream")
    audio_analysis: Optional[Dict[str, Any]] = Field(None, description="Audio stream metrics if present")
    frames_sampled: int = Field(..., description="Total count of frames extracted for forensic analysis")
    frames_analyzed: int = Field(..., description="Count of frames successfully evaluated")
    suspicious_frame_count: int = Field(default=0, description="Count of frames triggering anomaly thresholds")
    suspicious_intervals: List[Dict[str, Any]] = Field(default_factory=list, description="Time ranges requiring manual inspection")
    temporal_consistency_score: float = Field(..., ge=0.0, le=100.0, description="Inter-frame motion & spectral continuity score")
    findings: List[str] = Field(default_factory=list, description="Video forensics observations")
    sampled_frames: List[VideoFrameSample] = Field(default_factory=list, description="Sampled frame metrics and markers")
    gemini_analysis: Optional[Dict[str, Any]] = Field(default=None, description="Gemini multimodal video analysis")

class IdentityCrossCheckResult(BaseModel):
    applicant_name: Optional[str] = None
    credential_type: Optional[str] = None
    document_number: Optional[str] = None
    crosscheck_status: str = Field(default="NOT_APPLICABLE", description="VERIFIED, MISMATCH, SUSPICIOUS, or NOT_APPLICABLE")
    face_detected: bool = Field(default=False, description="Whether facial portrait was detected in media")
    face_match_confidence: Optional[float] = Field(None, description="Face match confidence against credential if available")
    discrepancies: List[str] = Field(default_factory=list)
    findings: List[str] = Field(default_factory=list)

class OCRTextBlock(BaseModel):
    text: str
    box: Optional[List[int]] = None
    confidence: Optional[float] = None

class OCRResult(BaseModel):
    extracted_text: str = ""
    character_count: int = 0
    detected_fields: Dict[str, Any] = Field(default_factory=dict)
    text_blocks: List[OCRTextBlock] = Field(default_factory=list)
    language: Optional[str] = "eng"
    document_summary: str = ""
    is_redacted: bool = True
    ocr_available: bool = True
    confidence_score: Optional[float] = None

class ForensicDimensions(BaseModel):
    content_understanding: str = Field(..., description="1. Content understanding: What does the file appear to contain?")
    forensic_integrity: str = Field(..., description="2. Forensic integrity: Were potential manipulation indicators found?")
    ai_generation_assessment: str = Field(..., description="3. AI-generation assessment: What did the detector estimate?")
    source_verification: str = Field(..., description="4. Source verification: Was a trusted issuer or source checked?")
    review_decision: str = Field(..., description="5. Review decision: Is the evidence sufficient or is human review required?")

class MediaAnalysisReport(BaseModel):
    report_id: str = Field(..., description="Unique media forensics report identifier (REP-MED-XXXX-XXXX)")
    dt_id: str = Field(..., description="TKYC Digital Trust ID (DT-MED-XXXX-XXXX)")
    analysis_id: Optional[str] = Field(None, description="Secure internal analysis identifier (ANL-MED-XXXX-XXXX)")
    filename: str
    media_type: str = Field(..., description="'image', 'video', or 'document'")
    file_format: str
    file_size_bytes: int
    primary_category: MediaCategory
    multi_category_flags: List[MediaCategory] = Field(default_factory=list)
    visual_category: Optional[str] = Field(default="Category uncertain", description="Classified visual content category")
    visual_category_confidence: Optional[float] = Field(default=None, description="Calibrated visual category confidence")
    trust_score: float = Field(..., ge=0.0, le=100.0, description="Calibrated multi-factor trust score")
    risk_tier: RiskTier
    defensible_status: Optional[str] = Field(default="No significant anomalies detected", description="Defensible outcome determination")
    ai_detection: AIGenerationResult
    manipulation_detection: ManipulationResult
    provenance: ProvenanceResult
    ocr_result: Optional[OCRResult] = None
    forensic_dimensions: Optional[ForensicDimensions] = None
    video_forensics: Optional[VideoForensicsResult] = None
    identity_crosscheck: Optional[IdentityCrossCheckResult] = None
    summary_findings: List[str] = Field(default_factory=list)
    recommended_next_steps: List[str] = Field(default_factory=list)
    gemini_analysis: Optional[Dict[str, Any]] = Field(default=None, description="Gemini AI structured image/video/document analysis")
    limitations_disclaimer: str = Field(
        default="Notice: Media authenticity assessments are probabilistic and multi-factor. Never treat forensic scores as 100% conclusive or label an entity fraudulent solely based on automated model inference. Manual officer review is required for escalated cases."
    )
    created_at: str
    review_status: str = Field(default="PENDING", description="PENDING, CONFIRMED_GENUINE, CONFIRMED_MANIPULATED, FLAGGED_SUSPICIOUS, DISMISSED")
    review_notes: Optional[str] = None
    reviewed_by: Optional[str] = None
    reviewed_at: Optional[str] = None
    audit_block_index: Optional[int] = None
    audit_block_hash: Optional[str] = None
    owner_uid: Optional[str] = Field(default=None, description="Authenticated Firebase UID or officer ID owning this report")

class MediaJobInfo(BaseModel):
    job_id: str
    status: MediaJobStatus
    progress_percent: int = Field(default=0, ge=0, le=100)
    current_step: str = Field(default="Initialized")
    error_message: Optional[str] = None
    report_id: Optional[str] = None
    owner_uid: Optional[str] = None
    created_at: str
    updated_at: str

class MediaReviewRequest(BaseModel):
    review_action: str = Field(..., description="CONFIRMED_GENUINE, CONFIRMED_MANIPULATED, FLAGGED_SUSPICIOUS, or DISMISSED")
    reviewer_name: str
    notes: str

class MediaReviewResponse(BaseModel):
    success: bool
    report_id: str
    review_status: str
    updated_report: MediaAnalysisReport


# ==================== APPLICANT PORTAL, TID/TOKEN & CERTIFICATE SCHEMAS ====================

class ApplicantVerificationStatus(str, Enum):
    DRAFT = "Draft"
    SUBMITTED = "Submitted"
    UNDER_REVIEW = "Under Review"
    VERIFICATION_IN_PROGRESS = "Verification In Progress"
    VERIFIED = "Verified"
    REJECTED = "Rejected"
    ACTION_REQUIRED = "Action Required"


class VerificationDraftRequest(BaseModel):
    application_id: Optional[str] = None
    applicant_name: str
    date_of_birth: Optional[str] = None
    gender: Optional[str] = None
    phone: Optional[str] = None
    nationality: Optional[str] = None
    credential_type: str = "Aadhaar Card"
    document_number: str
    consent_given: bool = False


class VerificationReviewUpdateRequest(BaseModel):
    status: ApplicantVerificationStatus
    applicant_feedback: Optional[str] = None
    internal_reviewer_notes: Optional[str] = None


class ApplicantVerificationPublicView(BaseModel):
    """Applicant-safe view: excludes internal reviewer notes, reviewer IDs, and internal fraud heuristics."""
    application_id: str
    case_id: Optional[str] = None
    tid: Optional[str] = None
    token_id: Optional[str] = None
    applicant_uid: str
    applicant_name: str
    applicant_email: str
    date_of_birth: Optional[str] = None
    gender: Optional[str] = None
    phone: Optional[str] = None
    nationality: Optional[str] = None
    credential_type: str
    document_number_masked: str
    consent_given: bool
    consent_timestamp: Optional[str] = None
    status: ApplicantVerificationStatus
    document_verification_status: str
    selfie_liveness_status: str
    reviewer_status: str
    applicant_feedback: Optional[str] = None
    ocr_summary: Dict[str, Any] = Field(default_factory=dict)
    consistency_checks: List[Dict[str, Any]] = Field(default_factory=list)
    document_filename: Optional[str] = None
    selfie_filename: Optional[str] = None
    certificate_id: Optional[str] = None
    certificate_eligible: bool = False
    certificate_issued_at: Optional[str] = None
    certificate_hash: Optional[str] = None
    submitted_at: Optional[str] = None
    created_at: str
    updated_at: str
    verified_at: Optional[str] = None


class OfficerVerificationView(ApplicantVerificationPublicView):
    """Full officer-only view including internal reviewer notes, case assessment link, and forensic summary."""
    internal_reviewer_notes: Optional[str] = None
    reviewed_by: Optional[str] = None
    forensic_summary: Dict[str, Any] = Field(default_factory=dict)


class CertificateRecord(BaseModel):
    certificate_id: str
    application_id: str
    tid: str
    token_id: str
    applicant_uid: str
    verified_name: str
    credential_type: str
    verification_result: str = "VERIFIED"
    verification_scope: str
    verified_at: Optional[str] = None
    issued_at: str
    issued_by: str
    issuing_authority: str = "TrustX AI – Digital Identity Verification Authority"
    integrity_hash: str
    audit_block_hash: Optional[str] = None
    revoked: bool = False
    revoked_at: Optional[str] = None
    revoked_by: Optional[str] = None
    revocation_reason: Optional[str] = None


class VerificationRevokeRequest(BaseModel):
    reason: str = Field(..., min_length=4, max_length=1000)
    internal_reviewer_notes: Optional[str] = None


class PublicTokenVerificationResponse(BaseModel):
    valid: bool
    status: str
    tid: Optional[str] = None
    token_id: Optional[str] = None
    certificate_id: Optional[str] = None
    verified_name: Optional[str] = None
    credential_type: Optional[str] = None
    verification_date: Optional[str] = None
    integrity_hash: Optional[str] = None
    issuer: str = "TrustX AI – Digital Identity Verification Authority"
    scope: str = "Document OCR, Biometric Liveness, and Authorized Officer Approval"
    disclaimer: str = (
        "Verification Scope Disclaimer: This TrustX AI verification record confirms that the holder's submitted "
        "identity credential and live biometric portrait passed multi-modal forensic, consistency, and authorized "
        "officer review checks as of the verification date. It does not replace statutory government registries."
    )





