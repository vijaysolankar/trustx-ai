export type RiskTier = 
  | 'LOW_RISK_FAST_TRACK' 
  | 'MODERATE_RISK_REVIEW' 
  | 'HIGH_RISK_FLAG' 
  | 'CRITICAL_ANOMALY';

export type ReviewAction = 
  | 'PENDING' 
  | 'APPROVED' 
  | 'REJECTED' 
  | 'ESCALATED' 
  | 'REQUEST_ADDITIONAL_EVIDENCE';

export interface XAIWaterfallItem {
  factor_name: string;
  category: string;
  impact_value: number;
  cumulative_score: number;
  description: string;
}

export interface XAIRadarScores {
  document_authenticity: number;
  facial_consistency: number;
  liveness_integrity: number;
  metadata_validity: number;
  contextual_trust: number;
}

export interface DocumentForensicsResult {
  tamper_risk_score: number;
  ela_anomaly_detected: boolean;
  ela_max_divergence: number;
  noise_inconsistency_score: number;
  metadata_risk_score: number;
  metadata_software_detected: string[];
  compression_resave_detected: boolean;
  text_boundary_anomaly: boolean;
  findings: string[];
  ela_heatmap_base64?: string;
  confidence_score: number;
}

export interface BiometricResult {
  biometric_match_confidence: number;
  liveness_risk_score: number;
  passive_liveness_verdict: string;
  frequency_spectrum_anomaly: number;
  specular_glare_score: number;
  facial_boundary_blur_score: number;
  cosine_similarity: number;
  findings: string[];
  confidence_score: number;
}

export interface ContextualRiskResult {
  context_risk_score: number;
  ip_risk_score: number;
  device_integrity_score: number;
  keystroke_anomaly_detected: boolean;
  paste_anomaly_detected: boolean;
  submission_speed_risk: number;
  synthetic_identity_flag: boolean;
  findings: string[];
}

export interface DigitalTrustAssessment {
  case_id: string;
  timestamp: string;
  digital_trust_score: number;
  risk_tier: RiskTier;
  confidence_interval: {
    ci_lower: number;
    ci_upper: number;
    margin: number;
    confidence_level: string;
    formula: string;
  };
  recommended_action: string;
  human_review_required: boolean;
  natural_language_explanation: string;
  waterfall_breakdown: XAIWaterfallItem[];
  radar_scores: XAIRadarScores;
  document_forensics: DocumentForensicsResult;
  biometric_verification: BiometricResult;
  contextual_risk: ContextualRiskResult;
  audit_hash: string;
  disclaimer: string;
}

export interface CaseRecord {
  case_id: string;
  created_at: string;
  applicant_name: string;
  credential_type: string;
  status: ReviewAction;
  assessment: DigitalTrustAssessment;
  reviewer_id?: string;
  reviewer_notes?: string;
  decision_timestamp?: string;
  document_image_url?: string;
  selfie_image_url?: string;
}

export interface AuditBlock {
  index: number;
  timestamp: number;
  iso_time: string;
  event_type: string;
  case_id: string;
  payload_hash: string;
  previous_hash: string;
  nonce: string;
  block_hash: string;
  details: Record<string, any>;
}

export interface SyntheticPersona {
  persona_id: string;
  name: string;
  doc_type: string;
  scenario_title: string;
  scenario_description: string;
  intended_risk_tier: RiskTier;
  expected_findings: string[];
  doc_image_file: string;
  selfie_image_file: string;
  ip_address: string;
  user_agent: string;
  simulated_keystroke_jitter: number;
  is_pasted: boolean;
}

export interface HealthInfo {
  status: string;
  app_name: string;
  version: string;
  environment: string;
  audit_blocks_count: number;
  total_cases_count: number;
  timestamp: string;
}
