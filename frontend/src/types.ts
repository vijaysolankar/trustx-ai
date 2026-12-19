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
  ela_heatmap_base64?: string | null;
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
  identity_verification?: IdentityVerificationResult | null;
  audit_hash: string;
  disclaimer: string;
}

export type FieldMatchStatus = 'MATCH' | 'MISMATCH' | 'MISSING' | 'INCONCLUSIVE';

export type FieldDiscrepancyType =
  | 'NONE'
  | 'EXACT_MATCH'
  | 'NORMALIZED_EQUIVALENT'
  | 'MINOR_TYPO_OR_TRANSLITERATION'
  | 'CRITICAL_VALUE_MISMATCH'
  | 'DATE_FORMAT_VARIATION'
  | 'UNREADABLE_OR_OCCLUDED'
  | 'PARTIAL_TOKEN_MATCH';

export interface FieldVerificationItem {
  field_name: string;
  expected_value: string;
  observed_value?: string | null;
  normalized_expected?: string | null;
  normalized_observed?: string | null;
  match_status: FieldMatchStatus;
  similarity_score: number;
  discrepancy_type: FieldDiscrepancyType;
  evidence_source: string;
  explanation: string;
  confidence: number;
}

export interface CrossDocumentContradiction {
  field_name: string;
  source_a: string;
  value_a: string;
  source_b: string;
  value_b: string;
  contradiction_severity: string;
  detail: string;
}

export interface VerificationDimensions {
  face_similarity_score: number;
  face_match_verdict: string;
  liveness_integrity_score: number;
  liveness_verdict: string;
  document_authenticity_score: number;
  document_forensic_verdict: string;
  cross_field_consistency_score: number;
  consistency_verdict: string;
  authoritative_attestation_present: boolean;
  authoritative_attestation_status: string;
}

export interface IdentityVerificationResult {
  verification_id: string;
  dt_id?: string | null;
  case_id: string;
  timestamp: string;
  consent_recorded: boolean;
  consent_timestamp?: string | null;
  dimensions: VerificationDimensions;
  field_results: FieldVerificationItem[];
  overall_field_match_rate: number;
  total_fields_checked: number;
  matched_fields_count: number;
  mismatched_fields_count: number;
  missing_fields_count: number;
  inconclusive_fields_count: number;
  contradictions: CrossDocumentContradiction[];
  field_provenance: Record<string, string>;
  image_quality: {
    resolution: string;
    megapixels: number;
    sharpness_variance: number;
    mean_luminance: number;
    contrast_std: number;
    quality_score: number;
    quality_verdict: string;
    quality_findings: string[];
  };
  risk_impact_score: number;
  risk_findings: string[];
  requires_human_review: boolean;
  review_reasons: string[];
  recommended_action: string;
  limitations_disclaimer: string;
  model_version: string;
}

export interface CrossFieldVerifyResponse {
  success: boolean;
  verification: IdentityVerificationResult;
}

export interface CaseRecord {
  case_id: string;
  applicant_id?: string | null;
  dt_id?: string | null;
  created_at: string;
  applicant_name: string;
  credential_type: string;
  status: ReviewAction;
  assessment: DigitalTrustAssessment;
  identity_verification?: IdentityVerificationResult | null;
  reviewer_id?: string | null;
  reviewer_notes?: string | null;
  decision_timestamp?: string | null;
  document_image_url?: string | null;
  selfie_image_url?: string | null;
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
  backend_healthy?: boolean;
  is_connected?: boolean;
  app_name: string;
  version: string;
  environment: string;
  audit_blocks_count: number;
  total_cases_count: number;
  total_documents_count?: number;
  ocr_available?: boolean;
  auth_available?: boolean;
  persistence_status?: string;
  ai_engines?: Record<
    string,
    {
      status: string;
      name?: string;
      version?: string;
      available?: boolean;
      capabilities?: string[];
      details?: string;
    }
  >;
  timestamp: string;
}

export interface DetectionModule {
  id: string;
  name: string;
  category: string;
  status: 'Online' | 'Experimental' | 'Standby' | 'Offline' | 'Not configured' | 'Unavailable';
  latency: string;
  accuracy: string;
  description: string;
  version: string;
  engineName: string;
  is_verified?: boolean;
}

export interface DashboardTrendPoint {
  date: string;
  trustScore: number;
  verifiedCount: number;
  anomalyCount: number;
}

export interface DashboardSummary {
  total_cases: number;
  pending_cases: number;
  verified_cases: number;
  flagged_cases: number;
  average_trust_score: number;
  trend_series: DashboardTrendPoint[];
  modules: DetectionModule[];
  audit_blocks_count: number;
  is_audit_chain_valid: boolean;
  app_version: string;
  environment: string;
}

export interface DigiLockerSimulateResponse {
  is_demo_mode: boolean;
  disclaimer: string;
  verification_status: string;
  credential_type: string;
  document_number: string;
  authority: string;
  signature_valid: boolean;
  returned_fields: Record<string, any>;
  audit_block_hash: string;
  timestamp: string;
}

export interface AlertItem {
  id: string;
  type: 'critical' | 'warning' | 'info' | 'success';
  title: string;
  message: string;
  timestamp: string;
  caseId?: string;
  read?: boolean;
}

export interface ReportItem {
  id: string;
  title: string;
  period: string;
  dateGenerated: string;
  casesAnalyzed: number;
  avgTrustScore: number;
  complianceRate: number;
  flaggedRate: number;
  format: 'PDF' | 'JSON' | 'CSV';
  fileSize: string;
  audit_block_hash?: string;
}

export interface UserProfile {
  name: string;
  email: string;
  role:
    | 'Applicant'
    | 'Senior Trust Officer'
    | 'Forensic Investigator'
    | 'Forensics Specialist'
    | 'Compliance Auditor'
    | 'Analyst'
    | 'System Admin'
    | 'System Administrator';
  badgeId: string;
  avatarUrl?: string;
  department: string;
  lastLogin: string;
  tid?: string | null;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  duration?: number;
}

// ==================== AUTHENTICATION TYPES ====================

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
  badge_id: string;
  department: string;
  created_at: string;
  is_active: boolean;
  last_login?: string | null;
  tid?: string | null;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  refresh_token?: string | null;
  expires_in?: number;
  user: AuthUser;
}

export interface ForgotPasswordResponse {
  message: string;
  reset_token?: string | null;
  delivery_method: string;
}

export interface ResetPasswordResponse {
  message: string;
  success: boolean;
}

// ==================== DOCUMENT FORENSICS & AUTHENTICITY TYPES ====================

export type AuthenticityCategory =
  | 'Verified by Trusted Source'
  | 'No Significant Anomalies Detected'
  | 'Potentially Manipulated'
  | 'Potentially AI-Generated'
  | 'Needs Human Review'
  | 'Unable to Determine';

export interface OcrLowConfidenceToken {
  text: string;
  confidence: number;
  pageNumber?: number;
}

export interface OcrPageResult {
  pageNumber: number;
  method: 'native_pdf_text' | 'ocr' | 'failed';
  status: 'completed' | 'empty' | 'failed';
  text: string;
  characterCount: number;
  confidence: number | null;
  previewUrl?: string | null;
  lowConfidenceTokens?: OcrLowConfidenceToken[];
  error?: string | null;
}

export interface OcrExtractionResult {
  fileKind: 'image' | 'pdf';
  mimeType: string;
  language: string;
  fullText: string;
  characterCount: number;
  wordCount: number;
  confidence: number | null;
  totalPages: number;
  pages: OcrPageResult[];
  lowConfidenceTokens: OcrLowConfidenceToken[];
  isHandwritingSuspected: boolean;
  hasLowConfidenceWarning: boolean;
  warnings: string[];
  previewUrls: string[];
  engineName: string;
}

export interface ExtractedFieldItem {
  key: string;
  label: string;
  value: string;
  category?: string;
}

export interface ImageVisualUnderstanding {
  visualType: string;
  confidence: number;
  description: string;
  visualElements: string[];
  textPresent: boolean;
}

export interface DocumentSummaryData {
  documentType: string;
  detectedInformation: ExtractedFieldItem[];
  contentOverview: string;
  importantInformation: string[];
  isUncertain: boolean;
  uncertaintyNotes: string[];
}

export interface DocumentUnderstandingResult {
  documentType:
    | 'Identity Document'
    | 'Educational Document'
    | 'Certificate'
    | 'Invoice / Receipt'
    | 'General Document';
  extractedFields: ExtractedFieldItem[];
  summary: DocumentSummaryData;
  imageUnderstanding: ImageVisualUnderstanding | null;
  authenticityNote: string;
}

export interface DocumentAnalysisFinding {
  title: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  description: string;
  evidence: string;
}

export interface DocumentAnalysisReport {
  document_id: string;
  dt_id?: string | null;
  case_id: string;
  filename: string;
  file_type: string;
  file_size_bytes: number;
  category: AuthenticityCategory;
  authenticity_score: number;
  tamper_risk_score: number;
  ai_generation_probability: number;
  is_ai_generated_suspect: boolean;
  is_tampered_suspect: boolean;
  structure_findings: Record<string, any>;
  image_forensics: {
    ela_max_divergence?: number;
    ela_mean_divergence?: number;
    ela_anomaly_detected?: boolean;
    noise_inconsistency_ratio?: number;
    noise_risk_score?: number;
    copy_move_cloning_detected?: boolean;
    cloned_patches_count?: number;
    ai_generation_probability?: number;
    [key: string]: any;
  };
  ocr_findings: {
    text?: string;
    character_count?: number;
    confidence_score?: number | null;
    language?: string;
    page_results?: any[];
    detected_fields?: {
      dates?: string[];
      aadhaar_number?: string;
      pan_number?: string;
      passport_number?: string;
      [key: string]: any;
    };
    [key: string]: any;
  };
  document_understanding?: Record<string, any> | null;
  source_verification: {
    digital_signature_present?: boolean;
    trusted_authority_matched?: boolean;
    digilocker_compatible?: boolean;
    [key: string]: any;
  };
  findings: DocumentAnalysisFinding[];
  ela_heatmap_base64?: string | null;
  preview_image_base64?: string | null;
  recommended_action: string;
  limitations_disclaimer: string;
  model_version: string;
  analyzed_at: string;
}

// ==================== MEDIA AUTHENTICITY & FORENSICS TYPES ====================

export type MediaCategory =
  | 'Likely Camera-Captured / Original'
  | 'Likely AI-Generated / Synthetic'
  | 'Potentially Human-Edited / Manipulated'
  | 'Potentially AI-Edited / Hybrid'
  | 'Inconclusive / Requires Manual Review';

export type C2PAStatus = 'VALID' | 'INVALID' | 'NOT_FOUND' | 'UNSUPPORTED';

export type MediaJobStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface AIGenerationResult {
  model_name: string;
  model_version: string;
  ai_generation_score: number;
  verdict: 'LIKELY_SYNTHETIC' | 'LIKELY_ORGANIC' | 'AMBIGUOUS';
  spectral_entropy: number;
  high_freq_decay_rate: number;
  checkerboard_artifact_score: number;
  gan_grid_anomaly: number;
  findings: string[];
  calibration_info: Record<string, any>;
  status: 'AVAILABLE' | 'UNAVAILABLE' | 'INCONCLUSIVE';
}

export interface ManipulationResult {
  tamper_risk_score: number;
  verdict: 'CLEAN' | 'POTENTIALLY_MANIPULATED' | 'LOCALIZED_EDITS_DETECTED';
  ela_max_divergence: number;
  ela_anomaly_detected: boolean;
  noise_inconsistency_score: number;
  splicing_detected: boolean;
  copy_move_clones_detected: boolean;
  cloned_regions_count: number;
  findings: string[];
  ela_heatmap_base64?: string | null;
  heatmap_description: string;
}

export interface ProvenanceResult {
  c2pa_status: C2PAStatus;
  has_c2pa_manifest: boolean;
  manifest_title?: string | null;
  claim_generator?: string | null;
  issuer?: string | null;
  assertions: Array<Record<string, any>>;
  ai_declarations: string[];
  exif_metadata: Record<string, any>;
  camera_make?: string | null;
  camera_model?: string | null;
  software?: string | null;
  capture_timestamp?: string | null;
  gps_coordinates_present: boolean;
  sha256_hash: string;
  md5_hash: string;
  metadata_anomalies: string[];
  findings: string[];
}

export interface VideoFrameSample {
  frame_index: number;
  timestamp_sec: number;
  ai_generation_score: number;
  tamper_score: number;
  facial_boundary_blur?: number | null;
  is_suspicious: boolean;
  thumbnail_base64?: string | null;
  reasons: string[];
}

export interface GeminiAuthenticityAssessment {
  observed_evidence: string[];
  possible_manipulation_indicators: string[];
  ai_generated_assessment: string;
  uncertain_or_inconclusive_findings: string[];
}

export interface GeminiAnalysisResult {
  gemini_available: boolean;
  status: string;
  model: string;
  analysis_type?: string;
  objects_and_content?: string[];
  description?: string;
  visible_text?: string;
  document_type?: string;
  extracted_entities?: {
    names?: string[];
    dates?: string[];
    numbers?: string[];
    important_info?: string[];
  };
  video_summary?: string;
  scenes_and_objects?: string[];
  timestamp_observations?: Array<{
    timestamp_sec: number;
    observation: string;
    visible_text?: string;
    inconsistency_flag?: boolean;
  }>;
  document_overview?: string;
  main_information?: string;
  important_names?: string[];
  dates?: string[];
  numbers?: string[];
  key_points?: string[];
  missing_or_unreadable_information?: string[];
  ai_summary?: string;
  facts_vs_interpretation_note?: string;
  visual_inconsistencies?: string[];
  editing_indicators?: string[];
  authenticity_assessment?: GeminiAuthenticityAssessment;
  limitations_disclaimer?: string;
}

export interface VideoForensicsResult {
  is_video: boolean;
  duration_seconds: number;
  fps: number;
  total_frames: number;
  resolution: string;
  codec: string;
  has_audio: boolean;
  audio_analysis?: Record<string, any> | null;
  frames_sampled: number;
  frames_analyzed: number;
  suspicious_frame_count: number;
  suspicious_intervals: Array<{
    start_time: number;
    end_time: number;
    reasons: string[];
  }>;
  temporal_consistency_score: number;
  findings: string[];
  sampled_frames: VideoFrameSample[];
  gemini_analysis?: GeminiAnalysisResult | null;
}

export interface IdentityCrossCheckResult {
  applicant_name?: string | null;
  credential_type?: string | null;
  document_number?: string | null;
  crosscheck_status: 'VERIFIED' | 'MISMATCH' | 'SUSPICIOUS' | 'NOT_APPLICABLE';
  face_detected: boolean;
  face_match_confidence?: number | null;
  discrepancies: string[];
  findings: string[];
}

export interface OCRTextBlock {
  text: string;
  box?: [number, number, number, number];
  confidence?: number;
}

export interface OCRResult {
  extracted_text: string;
  character_count: number;
  detected_fields: Record<string, any>;
  text_blocks: OCRTextBlock[];
  language: string;
  document_summary: string;
  is_redacted: boolean;
  ocr_available: boolean;
  confidence_score?: number;
}

export interface ForensicDimensions {
  content_understanding: string;
  forensic_integrity: string;
  ai_generation_assessment: string;
  source_verification: string;
  review_decision: string;
}

export interface MediaAnalysisReport {
  report_id: string;
  dt_id: string;
  analysis_id?: string;
  filename: string;
  media_type: 'image' | 'video' | 'document';
  file_format: string;
  file_size_bytes: number;
  primary_category: MediaCategory;
  multi_category_flags: MediaCategory[];
  visual_category?: string;
  visual_category_confidence?: number;
  trust_score: number;
  risk_tier: RiskTier;
  defensible_status?: string;
  ai_detection: AIGenerationResult;
  manipulation_detection: ManipulationResult;
  provenance: ProvenanceResult;
  ocr_result?: OCRResult;
  forensic_dimensions?: ForensicDimensions;
  video_forensics?: VideoForensicsResult | null;
  identity_crosscheck?: IdentityCrossCheckResult | null;
  summary_findings: string[];
  recommended_next_steps?: string[];
  gemini_analysis?: GeminiAnalysisResult | null;
  limitations_disclaimer: string;
  created_at: string;
  review_status: 'PENDING' | 'CONFIRMED_GENUINE' | 'CONFIRMED_MANIPULATED' | 'FLAGGED_SUSPICIOUS' | 'DISMISSED';
  review_notes?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  audit_block_index?: number | null;
  audit_block_hash?: string | null;
  owner_uid?: string | null;
}

export interface MediaJobInfo {
  job_id: string;
  status: MediaJobStatus;
  progress_percent: number;
  current_step: string;
  error_message?: string | null;
  report_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface MediaReviewRequest {
  review_action: 'CONFIRMED_GENUINE' | 'CONFIRMED_MANIPULATED' | 'FLAGGED_SUSPICIOUS' | 'DISMISSED';
  reviewer_name: string;
  notes: string;
}

export interface MediaReviewResponse {
  success: boolean;
  report_id: string;
  review_status: string;
  updated_report: MediaAnalysisReport;
}

// ==================== APPLICANT PORTAL, TID/TOKEN & CERTIFICATE TYPES ====================

export type ApplicantVerificationStatus =
  | 'Draft'
  | 'Submitted'
  | 'Under Review'
  | 'Verification In Progress'
  | 'Verified'
  | 'Rejected'
  | 'Action Required';

export interface ApplicantVerificationRecord {
  application_id: string;
  case_id?: string | null;
  tid?: string | null;
  token_id?: string | null;
  applicant_uid: string;
  applicant_name: string;
  applicant_email: string;
  date_of_birth?: string | null;
  gender?: string | null;
  phone?: string | null;
  nationality?: string | null;
  credential_type: string;
  document_number_masked: string;
  consent_given: boolean;
  consent_timestamp?: string | null;
  status: ApplicantVerificationStatus;
  document_verification_status: string;
  selfie_liveness_status: string;
  reviewer_status: string;
  applicant_feedback?: string | null;
  ocr_summary: {
    document_authenticity_verdict?: string;
    consistency_verdict?: string;
    overall_field_match_rate?: number;
    matched_fields?: number;
    total_fields_checked?: number;
    mismatched_fields?: number;
    fields?: Record<string, { expected?: string; observed?: string | null; status?: string }>;
    image_quality_verdict?: string;
    ela_checked?: boolean;
    tamper_indicator?: boolean;
  };
  consistency_checks: Array<{
    field_name: string;
    expected_value: string;
    observed_value?: string | null;
    match_status: string;
    explanation: string;
  }>;
  document_filename?: string | null;
  selfie_filename?: string | null;
  certificate_id?: string | null;
  certificate_eligible: boolean;
  certificate_issued_at?: string | null;
  certificate_hash?: string | null;
  submitted_at?: string | null;
  created_at: string;
  updated_at: string;
  verified_at?: string | null;
}

export interface OfficerVerificationRecord extends ApplicantVerificationRecord {
  internal_reviewer_notes?: string | null;
  reviewed_by?: string | null;
  forensic_summary?: {
    digital_trust_score?: number;
    risk_tier?: string;
    tamper_risk_score?: number;
    biometric_match_confidence?: number;
    liveness_verdict?: string;
    audit_hash?: string;
  };
}

export interface PublicTokenVerificationResult {
  valid: boolean;
  status: string;
  tid?: string | null;
  token_id?: string | null;
  certificate_id?: string | null;
  verified_name?: string | null;
  credential_type?: string | null;
  verification_date?: string | null;
  integrity_hash?: string | null;
  issuer: string;
  scope: string;
  disclaimer: string;
}

export interface EmailOutboxItem {
  email_id: string;
  event_type: string;
  recipient_email: string;
  applicant_name: string;
  tid?: string | null;
  application_id?: string | null;
  verification_status?: string | null;
  subject: string;
  html_body: string;
  text_body: string;
  delivery_status: string;
  delivery_detail: string;
  delivery_attempts?: number;
  last_error?: string | null;
  sent_at: string;
}
