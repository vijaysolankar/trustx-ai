import { CaseRecord, AuditBlock, SyntheticPersona, AuthUser, DocumentAnalysisReport } from './types';

export const MOCK_USERS: Record<string, AuthUser> = {
  "officer.chen@trustx.ai": {
    "id": "USR-ACHEN-9921",
    "email": "officer.chen@trustx.ai",
    "full_name": "Dr. Aria Chen",
    "role": "Senior Trust Officer",
    "badge_id": "AUTH-9921",
    "department": "Forensic Intelligence Division",
    "created_at": "2026-10-16 12:46:36Z",
    "is_active": true,
    "last_login": "2026-10-16 13:16:28Z"
  },
  "analyst.valkyrie@trustx.ai": {
    "id": "USR-BB458C34",
    "email": "analyst.valkyrie@trustx.ai",
    "full_name": "Valkyrie Security Specialist",
    "role": "Forensics Specialist",
    "badge_id": "AUTH-7454",
    "department": "Digital Trust Forensic Unit",
    "created_at": "2026-10-16 13:05:11Z",
    "is_active": true,
    "last_login": null
  }
};

export const INITIAL_MOCK_CASES: CaseRecord[] = [
  {
    "case_id": "SYNTH-ELENA-B3D1",
    "created_at": "2026-10-15 02:29:31Z",
    "applicant_name": "Elena Vance",
    "credential_type": "National ID",
    "status": "PENDING",
    "assessment": {
      "case_id": "SYNTH-ELENA-B3D1",
      "timestamp": "2026-10-15 02:29:31Z",
      "digital_trust_score": 78.2,
      "risk_tier": "MODERATE_RISK_REVIEW",
      "confidence_interval": {
        "ci_lower": 73.9,
        "ci_upper": 82.5,
        "margin": 4.3,
        "confidence_level": "95%",
        "formula": "\u03bc \u00b1 1.96 * SE"
      },
      "recommended_action": "Moderate risk indicators observed. Mandatory human officer review required before verification.",
      "human_review_required": true,
      "natural_language_explanation": "TrustX AI evaluation completed with an overall Digital Trust Score of 78.2/100, classifying this transaction under 'MODERATE RISK REVIEW'.\n\nModality synthesis indicates that the submitted credential document is flagged for potential tampering (risk: 44.3/100), while the biometric liveness inspection is consistent with facial match (13.6% confidence).\n\nNo critical tampering, spectral moir\u00e9, or synthetic identity ring anomalies were detected across primary inspection vectors.\n\nEthical AI Protocol: Moderate risk indicators observed. Mandatory human officer review required before verification. Under no circumstances should automated rejection or acceptance be executed without verified human officer oversight.",
      "waterfall_breakdown": [
        {
          "factor_name": "Base Verification Anchor",
          "category": "Baseline",
          "impact_value": 100.0,
          "cumulative_score": 100.0,
          "description": "Initial maximum theoretical trust ceiling before evidence evaluation."
        },
        {
          "factor_name": "Document Forensics Risk",
          "category": "Document Forensics",
          "impact_value": -15.5,
          "cumulative_score": 84.5,
          "description": "Weighted deduction (35% weight) from Error Level Analysis and noise variance testing."
        },
        {
          "factor_name": "Biometric Liveness Risk",
          "category": "Biometrics",
          "impact_value": -3.0,
          "cumulative_score": 81.5,
          "description": "Weighted deduction (30% weight) from 2D FFT presentation attack screening and face match."
        },
        {
          "factor_name": "Metadata Integrity Risk",
          "category": "Metadata",
          "impact_value": -2.2,
          "cumulative_score": 79.3,
          "description": "Weighted deduction (15% weight) from EXIF software signatures and hardware tags."
        },
        {
          "factor_name": "Contextual Dynamics Risk",
          "category": "Context & Behavior",
          "impact_value": -1.0,
          "cumulative_score": 78.3,
          "description": "Weighted deduction (20% weight) from network IP reputation, keystroke dynamics, and device integrity."
        }
      ],
      "radar_scores": {
        "document_authenticity": 55.7,
        "facial_consistency": 13.6,
        "liveness_integrity": 90.0,
        "metadata_validity": 85.0,
        "contextual_trust": 95.0
      },
      "document_forensics": {
        "tamper_risk_score": 44.3,
        "ela_anomaly_detected": false,
        "ela_max_divergence": 39.0,
        "noise_inconsistency_score": 100.0,
        "metadata_risk_score": 15.0,
        "metadata_software_detected": [],
        "compression_resave_detected": false,
        "text_boundary_anomaly": false,
        "findings": [
          "ELA compression distribution is largely uniform across document surface (Max Error: 39.0).",
          "Significant sensor noise variance discrepancy across image blocks (Ratio: 8.81x), suggesting composite image layers.",
          "Document image contains no camera EXIF metadata (typical of web download, screenshot, or stripped files)."
        ],
        "ela_heatmap_base64": null,
        "confidence_score": 95.0
      },
      "biometric_verification": {
        "biometric_match_confidence": 13.6,
        "liveness_risk_score": 10.0,
        "passive_liveness_verdict": "Likely Authentic Live Capture",
        "frequency_spectrum_anomaly": 3.68,
        "specular_glare_score": 0.0,
        "facial_boundary_blur_score": 5.0,
        "cosine_similarity": 0.302,
        "findings": [
          "Natural continuous radial frequency distribution in 2D FFT (High/Mid Ratio: 0.206, Peak: 3.7\u03c3).",
          "Low facial consistency between document avatar and selfie (Cosine: 0.302). Identity mismatch risk."
        ],
        "confidence_score": 84.0
      },
      "contextual_risk": {
        "context_risk_score": 5.0,
        "ip_risk_score": 5.0,
        "device_integrity_score": 95.0,
        "keystroke_anomaly_detected": false,
        "paste_anomaly_detected": false,
        "submission_speed_risk": 5.0,
        "synthetic_identity_flag": false,
        "findings": [
          "Standard residential/commercial ISP network telemetry (142.250.190.46).",
          "Client browser environment signature appears standard and non-emulated.",
          "Natural human keystroke biometric timing variance observed (64.5ms jitter)."
        ]
      },
      "audit_hash": "4c8b987f463b2c9278815af88a4e9bb7d502f0d69335b4abb05e151a2e9a7d27",
      "disclaimer": "AI-Assisted Assessment Notice: This evaluation is probabilistic evidence of digital trust and potential manipulation. It does not constitute 100% certainty. In accordance with ethical AI standards, high-stakes decisions require qualified human officer verification."
    },
    "reviewer_id": null,
    "reviewer_notes": null,
    "decision_timestamp": null,
    "document_image_url": "/data/synthetic_samples/elena_vance_id.jpg",
    "selfie_image_url": "/data/synthetic_samples/elena_vance_selfie.jpg"
  },
  {
    "case_id": "CASE-2FD7F2E7",
    "created_at": "2026-10-15 02:29:31Z",
    "applicant_name": "Test Candidate",
    "credential_type": "Passport",
    "status": "PENDING",
    "assessment": {
      "case_id": "CASE-2FD7F2E7",
      "timestamp": "2026-10-15 02:29:31Z",
      "digital_trust_score": 92.0,
      "risk_tier": "LOW_RISK_FAST_TRACK",
      "confidence_interval": {
        "ci_lower": 87.7,
        "ci_upper": 96.3,
        "margin": 4.3,
        "confidence_level": "95%",
        "formula": "\u03bc \u00b1 1.96 * SE"
      },
      "recommended_action": "Eligible for fast-track verification. Periodic supervisor spot-check recommended.",
      "human_review_required": false,
      "natural_language_explanation": "TrustX AI evaluation completed with an overall Digital Trust Score of 92.0/100, classifying this transaction under 'LOW RISK FAST TRACK'.\n\nModality synthesis indicates that the submitted credential document is clean and consistent, while the biometric liveness inspection is consistent with facial match (5.0% confidence).\n\nNo critical tampering, spectral moir\u00e9, or synthetic identity ring anomalies were detected across primary inspection vectors.\n\nEthical AI Protocol: Eligible for fast-track verification. Periodic supervisor spot-check recommended. Under no circumstances should automated rejection or acceptance be executed without verified human officer oversight.",
      "waterfall_breakdown": [
        {
          "factor_name": "Base Verification Anchor",
          "category": "Baseline",
          "impact_value": 100.0,
          "cumulative_score": 100.0,
          "description": "Initial maximum theoretical trust ceiling before evidence evaluation."
        },
        {
          "factor_name": "Document Forensics Risk",
          "category": "Document Forensics",
          "impact_value": -1.8,
          "cumulative_score": 98.2,
          "description": "Weighted deduction (35% weight) from Error Level Analysis and noise variance testing."
        },
        {
          "factor_name": "Biometric Liveness Risk",
          "category": "Biometrics",
          "impact_value": -3.0,
          "cumulative_score": 95.2,
          "description": "Weighted deduction (30% weight) from 2D FFT presentation attack screening and face match."
        },
        {
          "factor_name": "Metadata Integrity Risk",
          "category": "Metadata",
          "impact_value": -2.2,
          "cumulative_score": 93.0,
          "description": "Weighted deduction (15% weight) from EXIF software signatures and hardware tags."
        },
        {
          "factor_name": "Contextual Dynamics Risk",
          "category": "Context & Behavior",
          "impact_value": -1.0,
          "cumulative_score": 92.0,
          "description": "Weighted deduction (20% weight) from network IP reputation, keystroke dynamics, and device integrity."
        }
      ],
      "radar_scores": {
        "document_authenticity": 95.0,
        "facial_consistency": 5.0,
        "liveness_integrity": 90.0,
        "metadata_validity": 85.0,
        "contextual_trust": 95.0
      },
      "document_forensics": {
        "tamper_risk_score": 5.0,
        "ela_anomaly_detected": false,
        "ela_max_divergence": 0.0,
        "noise_inconsistency_score": 0.0,
        "metadata_risk_score": 15.0,
        "metadata_software_detected": [],
        "compression_resave_detected": false,
        "text_boundary_anomaly": false,
        "findings": [
          "ELA compression distribution is largely uniform across document surface (Max Error: 0.0).",
          "High-frequency sensor noise variance is consistent across image blocks (Ratio: 0.00x).",
          "Document image contains no camera EXIF metadata (typical of web download, screenshot, or stripped files)."
        ],
        "ela_heatmap_base64": null,
        "confidence_score": 95.0
      },
      "biometric_verification": {
        "biometric_match_confidence": 5.0,
        "liveness_risk_score": 10.0,
        "passive_liveness_verdict": "Likely Authentic Live Capture",
        "frequency_spectrum_anomaly": -0.49,
        "specular_glare_score": 0.0,
        "facial_boundary_blur_score": 5.0,
        "cosine_similarity": 0.0,
        "findings": [
          "Natural continuous radial frequency distribution in 2D FFT (High/Mid Ratio: 0.500, Peak: -0.5\u03c3).",
          "Low facial consistency between document avatar and selfie (Cosine: 0.000). Identity mismatch risk."
        ],
        "confidence_score": 84.0
      },
      "contextual_risk": {
        "context_risk_score": 5.0,
        "ip_risk_score": 5.0,
        "device_integrity_score": 95.0,
        "keystroke_anomaly_detected": false,
        "paste_anomaly_detected": false,
        "submission_speed_risk": 5.0,
        "synthetic_identity_flag": false,
        "findings": [
          "Standard residential/commercial ISP network telemetry (testclient).",
          "Client browser environment signature appears standard and non-emulated.",
          "Natural human keystroke biometric timing variance observed (60.0ms jitter)."
        ]
      },
      "audit_hash": "a3675a58925ecca3578a338867626d43e1a842cc54a31b88ff806c9f5f0466b7",
      "disclaimer": "AI-Assisted Assessment Notice: This evaluation is probabilistic evidence of digital trust and potential manipulation. It does not constitute 100% certainty. In accordance with ethical AI standards, high-stakes decisions require qualified human officer verification."
    },
    "reviewer_id": null,
    "reviewer_notes": null,
    "decision_timestamp": null,
    "document_image_url": "/data/uploads/CASE-2FD7F2E7_document.jpg",
    "selfie_image_url": "/data/uploads/CASE-2FD7F2E7_selfie.jpg"
  },
  {
    "case_id": "SYNTH-ELENA-AEDE",
    "created_at": "2026-10-15 02:29:45Z",
    "applicant_name": "Elena Vance",
    "credential_type": "National ID",
    "status": "PENDING",
    "assessment": {
      "case_id": "SYNTH-ELENA-AEDE",
      "timestamp": "2026-10-15 02:29:45Z",
      "digital_trust_score": 78.2,
      "risk_tier": "MODERATE_RISK_REVIEW",
      "confidence_interval": {
        "ci_lower": 73.9,
        "ci_upper": 82.5,
        "margin": 4.3,
        "confidence_level": "95%",
        "formula": "\u03bc \u00b1 1.96 * SE"
      },
      "recommended_action": "Moderate risk indicators observed. Mandatory human officer review required before verification.",
      "human_review_required": true,
      "natural_language_explanation": "TrustX AI evaluation completed with an overall Digital Trust Score of 78.2/100, classifying this transaction under 'MODERATE RISK REVIEW'.\n\nModality synthesis indicates that the submitted credential document is flagged for potential tampering (risk: 44.3/100), while the biometric liveness inspection is consistent with facial match (14.8% confidence).\n\nNo critical tampering, spectral moir\u00e9, or synthetic identity ring anomalies were detected across primary inspection vectors.\n\nEthical AI Protocol: Moderate risk indicators observed. Mandatory human officer review required before verification. Under no circumstances should automated rejection or acceptance be executed without verified human officer oversight.",
      "waterfall_breakdown": [
        {
          "factor_name": "Base Verification Anchor",
          "category": "Baseline",
          "impact_value": 100.0,
          "cumulative_score": 100.0,
          "description": "Initial maximum theoretical trust ceiling before evidence evaluation."
        },
        {
          "factor_name": "Document Forensics Risk",
          "category": "Document Forensics",
          "impact_value": -15.5,
          "cumulative_score": 84.5,
          "description": "Weighted deduction (35% weight) from Error Level Analysis and noise variance testing."
        },
        {
          "factor_name": "Biometric Liveness Risk",
          "category": "Biometrics",
          "impact_value": -3.0,
          "cumulative_score": 81.5,
          "description": "Weighted deduction (30% weight) from 2D FFT presentation attack screening and face match."
        },
        {
          "factor_name": "Metadata Integrity Risk",
          "category": "Metadata",
          "impact_value": -2.2,
          "cumulative_score": 79.3,
          "description": "Weighted deduction (15% weight) from EXIF software signatures and hardware tags."
        },
        {
          "factor_name": "Contextual Dynamics Risk",
          "category": "Context & Behavior",
          "impact_value": -1.0,
          "cumulative_score": 78.3,
          "description": "Weighted deduction (20% weight) from network IP reputation, keystroke dynamics, and device integrity."
        }
      ],
      "radar_scores": {
        "document_authenticity": 55.7,
        "facial_consistency": 14.8,
        "liveness_integrity": 90.0,
        "metadata_validity": 85.0,
        "contextual_trust": 95.0
      },
      "document_forensics": {
        "tamper_risk_score": 44.3,
        "ela_anomaly_detected": false,
        "ela_max_divergence": 39.0,
        "noise_inconsistency_score": 100.0,
        "metadata_risk_score": 15.0,
        "metadata_software_detected": [],
        "compression_resave_detected": false,
        "text_boundary_anomaly": false,
        "findings": [
          "ELA compression distribution is largely uniform across document surface (Max Error: 39.0).",
          "Significant sensor noise variance discrepancy across image blocks (Ratio: 8.81x), suggesting composite image layers.",
          "Document image contains no camera EXIF metadata (typical of web download, screenshot, or stripped files)."
        ],
        "ela_heatmap_base64": null,
        "confidence_score": 95.0
      },
      "biometric_verification": {
        "biometric_match_confidence": 14.8,
        "liveness_risk_score": 10.0,
        "passive_liveness_verdict": "Likely Authentic Live Capture",
        "frequency_spectrum_anomaly": 3.72,
        "specular_glare_score": 0.0,
        "facial_boundary_blur_score": 5.0,
        "cosine_similarity": 0.311,
        "findings": [
          "Natural continuous radial frequency distribution in 2D FFT (High/Mid Ratio: 0.207, Peak: 3.7\u03c3).",
          "Low facial consistency between document avatar and selfie (Cosine: 0.311). Identity mismatch risk."
        ],
        "confidence_score": 84.0
      },
      "contextual_risk": {
        "context_risk_score": 5.0,
        "ip_risk_score": 5.0,
        "device_integrity_score": 95.0,
        "keystroke_anomaly_detected": false,
        "paste_anomaly_detected": false,
        "submission_speed_risk": 5.0,
        "synthetic_identity_flag": false,
        "findings": [
          "Standard residential/commercial ISP network telemetry (142.250.190.46).",
          "Client browser environment signature appears standard and non-emulated.",
          "Natural human keystroke biometric timing variance observed (64.5ms jitter)."
        ]
      },
      "audit_hash": "631cc9025d604b3763e8fa82f819aef864210cc2ebe68c161da21b373f888396",
      "disclaimer": "AI-Assisted Assessment Notice: This evaluation is probabilistic evidence of digital trust and potential manipulation. It does not constitute 100% certainty. In accordance with ethical AI standards, high-stakes decisions require qualified human officer verification."
    },
    "reviewer_id": null,
    "reviewer_notes": null,
    "decision_timestamp": null,
    "document_image_url": "/data/synthetic_samples/elena_vance_id.jpg",
    "selfie_image_url": "/data/synthetic_samples/elena_vance_selfie.jpg"
  },
  {
    "case_id": "SYNTH-ELENA-2E45",
    "created_at": "2026-10-15 02:30:05Z",
    "applicant_name": "Elena Vance",
    "credential_type": "National ID",
    "status": "APPROVED",
    "assessment": {
      "case_id": "SYNTH-ELENA-2E45",
      "timestamp": "2026-10-15 02:30:05Z",
      "digital_trust_score": 78.2,
      "risk_tier": "MODERATE_RISK_REVIEW",
      "confidence_interval": {
        "ci_lower": 73.9,
        "ci_upper": 82.5,
        "margin": 4.3,
        "confidence_level": "95%",
        "formula": "\u03bc \u00b1 1.96 * SE"
      },
      "recommended_action": "Moderate risk indicators observed. Mandatory human officer review required before verification.",
      "human_review_required": true,
      "natural_language_explanation": "TrustX AI evaluation completed with an overall Digital Trust Score of 78.2/100, classifying this transaction under 'MODERATE RISK REVIEW'.\n\nModality synthesis indicates that the submitted credential document is flagged for potential tampering (risk: 44.3/100), while the biometric liveness inspection is consistent with facial match (15.4% confidence).\n\nNo critical tampering, spectral moir\u00e9, or synthetic identity ring anomalies were detected across primary inspection vectors.\n\nEthical AI Protocol: Moderate risk indicators observed. Mandatory human officer review required before verification. Under no circumstances should automated rejection or acceptance be executed without verified human officer oversight.",
      "waterfall_breakdown": [
        {
          "factor_name": "Base Verification Anchor",
          "category": "Baseline",
          "impact_value": 100.0,
          "cumulative_score": 100.0,
          "description": "Initial maximum theoretical trust ceiling before evidence evaluation."
        },
        {
          "factor_name": "Document Forensics Risk",
          "category": "Document Forensics",
          "impact_value": -15.5,
          "cumulative_score": 84.5,
          "description": "Weighted deduction (35% weight) from Error Level Analysis and noise variance testing."
        },
        {
          "factor_name": "Biometric Liveness Risk",
          "category": "Biometrics",
          "impact_value": -3.0,
          "cumulative_score": 81.5,
          "description": "Weighted deduction (30% weight) from 2D FFT presentation attack screening and face match."
        },
        {
          "factor_name": "Metadata Integrity Risk",
          "category": "Metadata",
          "impact_value": -2.2,
          "cumulative_score": 79.3,
          "description": "Weighted deduction (15% weight) from EXIF software signatures and hardware tags."
        },
        {
          "factor_name": "Contextual Dynamics Risk",
          "category": "Context & Behavior",
          "impact_value": -1.0,
          "cumulative_score": 78.3,
          "description": "Weighted deduction (20% weight) from network IP reputation, keystroke dynamics, and device integrity."
        }
      ],
      "radar_scores": {
        "document_authenticity": 55.7,
        "facial_consistency": 15.4,
        "liveness_integrity": 90.0,
        "metadata_validity": 85.0,
        "contextual_trust": 95.0
      },
      "document_forensics": {
        "tamper_risk_score": 44.3,
        "ela_anomaly_detected": false,
        "ela_max_divergence": 39.0,
        "noise_inconsistency_score": 100.0,
        "metadata_risk_score": 15.0,
        "metadata_software_detected": [],
        "compression_resave_detected": false,
        "text_boundary_anomaly": false,
        "findings": [
          "ELA compression distribution is largely uniform across document surface (Max Error: 39.0).",
          "Significant sensor noise variance discrepancy across image blocks (Ratio: 8.81x), suggesting composite image layers.",
          "Document image contains no camera EXIF metadata (typical of web download, screenshot, or stripped files)."
        ],
        "ela_heatmap_base64": null,
        "confidence_score": 95.0
      },
      "biometric_verification": {
        "biometric_match_confidence": 15.4,
        "liveness_risk_score": 10.0,
        "passive_liveness_verdict": "Likely Authentic Live Capture",
        "frequency_spectrum_anomaly": 3.68,
        "specular_glare_score": 0.0,
        "facial_boundary_blur_score": 5.0,
        "cosine_similarity": 0.316,
        "findings": [
          "Natural continuous radial frequency distribution in 2D FFT (High/Mid Ratio: 0.207, Peak: 3.7\u03c3).",
          "Low facial consistency between document avatar and selfie (Cosine: 0.316). Identity mismatch risk."
        ],
        "confidence_score": 84.0
      },
      "contextual_risk": {
        "context_risk_score": 5.0,
        "ip_risk_score": 5.0,
        "device_integrity_score": 95.0,
        "keystroke_anomaly_detected": false,
        "paste_anomaly_detected": false,
        "submission_speed_risk": 5.0,
        "synthetic_identity_flag": false,
        "findings": [
          "Standard residential/commercial ISP network telemetry (142.250.190.46).",
          "Client browser environment signature appears standard and non-emulated.",
          "Natural human keystroke biometric timing variance observed (64.5ms jitter)."
        ]
      },
      "audit_hash": "f48d1a3947b20f0872f640682f5c28589b9a738c33a95b18254dc3f8a0ca3154",
      "disclaimer": "AI-Assisted Assessment Notice: This evaluation is probabilistic evidence of digital trust and potential manipulation. It does not constitute 100% certainty. In accordance with ethical AI standards, high-stakes decisions require qualified human officer verification."
    },
    "reviewer_id": "OFFICER-TEST-99",
    "reviewer_notes": "All forensic indicators confirmed clean.",
    "decision_timestamp": "2026-10-15 02:30:05Z",
    "document_image_url": "/data/synthetic_samples/elena_vance_id.jpg",
    "selfie_image_url": "/data/synthetic_samples/elena_vance_selfie.jpg"
  },
  {
    "case_id": "CASE-983680EE",
    "created_at": "2026-10-15 02:30:05Z",
    "applicant_name": "Test Candidate",
    "credential_type": "Passport",
    "status": "PENDING",
    "assessment": {
      "case_id": "CASE-983680EE",
      "timestamp": "2026-10-15 02:30:05Z",
      "digital_trust_score": 92.0,
      "risk_tier": "LOW_RISK_FAST_TRACK",
      "confidence_interval": {
        "ci_lower": 87.7,
        "ci_upper": 96.3,
        "margin": 4.3,
        "confidence_level": "95%",
        "formula": "\u03bc \u00b1 1.96 * SE"
      },
      "recommended_action": "Eligible for fast-track verification. Periodic supervisor spot-check recommended.",
      "human_review_required": false,
      "natural_language_explanation": "TrustX AI evaluation completed with an overall Digital Trust Score of 92.0/100, classifying this transaction under 'LOW RISK FAST TRACK'.\n\nModality synthesis indicates that the submitted credential document is clean and consistent, while the biometric liveness inspection is consistent with facial match (5.0% confidence).\n\nNo critical tampering, spectral moir\u00e9, or synthetic identity ring anomalies were detected across primary inspection vectors.\n\nEthical AI Protocol: Eligible for fast-track verification. Periodic supervisor spot-check recommended. Under no circumstances should automated rejection or acceptance be executed without verified human officer oversight.",
      "waterfall_breakdown": [
        {
          "factor_name": "Base Verification Anchor",
          "category": "Baseline",
          "impact_value": 100.0,
          "cumulative_score": 100.0,
          "description": "Initial maximum theoretical trust ceiling before evidence evaluation."
        },
        {
          "factor_name": "Document Forensics Risk",
          "category": "Document Forensics",
          "impact_value": -1.8,
          "cumulative_score": 98.2,
          "description": "Weighted deduction (35% weight) from Error Level Analysis and noise variance testing."
        },
        {
          "factor_name": "Biometric Liveness Risk",
          "category": "Biometrics",
          "impact_value": -3.0,
          "cumulative_score": 95.2,
          "description": "Weighted deduction (30% weight) from 2D FFT presentation attack screening and face match."
        },
        {
          "factor_name": "Metadata Integrity Risk",
          "category": "Metadata",
          "impact_value": -2.2,
          "cumulative_score": 93.0,
          "description": "Weighted deduction (15% weight) from EXIF software signatures and hardware tags."
        },
        {
          "factor_name": "Contextual Dynamics Risk",
          "category": "Context & Behavior",
          "impact_value": -1.0,
          "cumulative_score": 92.0,
          "description": "Weighted deduction (20% weight) from network IP reputation, keystroke dynamics, and device integrity."
        }
      ],
      "radar_scores": {
        "document_authenticity": 95.0,
        "facial_consistency": 5.0,
        "liveness_integrity": 90.0,
        "metadata_validity": 85.0,
        "contextual_trust": 95.0
      },
      "document_forensics": {
        "tamper_risk_score": 5.0,
        "ela_anomaly_detected": false,
        "ela_max_divergence": 0.0,
        "noise_inconsistency_score": 0.0,
        "metadata_risk_score": 15.0,
        "metadata_software_detected": [],
        "compression_resave_detected": false,
        "text_boundary_anomaly": false,
        "findings": [
          "ELA compression distribution is largely uniform across document surface (Max Error: 0.0).",
          "High-frequency sensor noise variance is consistent across image blocks (Ratio: 0.00x).",
          "Document image contains no camera EXIF metadata (typical of web download, screenshot, or stripped files)."
        ],
        "ela_heatmap_base64": null,
        "confidence_score": 95.0
      },
      "biometric_verification": {
        "biometric_match_confidence": 5.0,
        "liveness_risk_score": 10.0,
        "passive_liveness_verdict": "Likely Authentic Live Capture",
        "frequency_spectrum_anomaly": -0.49,
        "specular_glare_score": 0.0,
        "facial_boundary_blur_score": 5.0,
        "cosine_similarity": 0.0,
        "findings": [
          "Natural continuous radial frequency distribution in 2D FFT (High/Mid Ratio: 0.500, Peak: -0.5\u03c3).",
          "Low facial consistency between document avatar and selfie (Cosine: 0.000). Identity mismatch risk."
        ],
        "confidence_score": 84.0
      },
      "contextual_risk": {
        "context_risk_score": 5.0,
        "ip_risk_score": 5.0,
        "device_integrity_score": 95.0,
        "keystroke_anomaly_detected": false,
        "paste_anomaly_detected": false,
        "submission_speed_risk": 5.0,
        "synthetic_identity_flag": false,
        "findings": [
          "Standard residential/commercial ISP network telemetry (testclient).",
          "Client browser environment signature appears standard and non-emulated.",
          "Natural human keystroke biometric timing variance observed (60.0ms jitter)."
        ]
      },
      "audit_hash": "a775b5d10e8f171c970a2093dc5cf1c0ba182e7be026fb7f0fe684f110147010",
      "disclaimer": "AI-Assisted Assessment Notice: This evaluation is probabilistic evidence of digital trust and potential manipulation. It does not constitute 100% certainty. In accordance with ethical AI standards, high-stakes decisions require qualified human officer verification."
    },
    "reviewer_id": null,
    "reviewer_notes": null,
    "decision_timestamp": null,
    "document_image_url": "/data/uploads/CASE-983680EE_document.jpg",
    "selfie_image_url": "/data/uploads/CASE-983680EE_selfie.jpg"
  },
  {
    "case_id": "SYNTH-ELENA-0E68",
    "created_at": "2026-10-15 02:30:33Z",
    "applicant_name": "Elena Vance",
    "credential_type": "National ID",
    "status": "PENDING",
    "assessment": {
      "case_id": "SYNTH-ELENA-0E68",
      "timestamp": "2026-10-15 02:30:33Z",
      "digital_trust_score": 78.2,
      "risk_tier": "MODERATE_RISK_REVIEW",
      "confidence_interval": {
        "ci_lower": 73.9,
        "ci_upper": 82.5,
        "margin": 4.3,
        "confidence_level": "95%",
        "formula": "\u03bc \u00b1 1.96 * SE"
      },
      "recommended_action": "Moderate risk indicators observed. Mandatory human officer review required before verification.",
      "human_review_required": true,
      "natural_language_explanation": "TrustX AI evaluation completed with an overall Digital Trust Score of 78.2/100, classifying this transaction under 'MODERATE RISK REVIEW'.\n\nModality synthesis indicates that the submitted credential document is flagged for potential tampering (risk: 44.3/100), while the biometric liveness inspection is consistent with facial match (14.1% confidence).\n\nNo critical tampering, spectral moir\u00e9, or synthetic identity ring anomalies were detected across primary inspection vectors.\n\nEthical AI Protocol: Moderate risk indicators observed. Mandatory human officer review required before verification. Under no circumstances should automated rejection or acceptance be executed without verified human officer oversight.",
      "waterfall_breakdown": [
        {
          "factor_name": "Base Verification Anchor",
          "category": "Baseline",
          "impact_value": 100.0,
          "cumulative_score": 100.0,
          "description": "Initial maximum theoretical trust ceiling before evidence evaluation."
        },
        {
          "factor_name": "Document Forensics Risk",
          "category": "Document Forensics",
          "impact_value": -15.5,
          "cumulative_score": 84.5,
          "description": "Weighted deduction (35% weight) from Error Level Analysis and noise variance testing."
        },
        {
          "factor_name": "Biometric Liveness Risk",
          "category": "Biometrics",
          "impact_value": -3.0,
          "cumulative_score": 81.5,
          "description": "Weighted deduction (30% weight) from 2D FFT presentation attack screening and face match."
        },
        {
          "factor_name": "Metadata Integrity Risk",
          "category": "Metadata",
          "impact_value": -2.2,
          "cumulative_score": 79.3,
          "description": "Weighted deduction (15% weight) from EXIF software signatures and hardware tags."
        },
        {
          "factor_name": "Contextual Dynamics Risk",
          "category": "Context & Behavior",
          "impact_value": -1.0,
          "cumulative_score": 78.3,
          "description": "Weighted deduction (20% weight) from network IP reputation, keystroke dynamics, and device integrity."
        }
      ],
      "radar_scores": {
        "document_authenticity": 55.7,
        "facial_consistency": 14.1,
        "liveness_integrity": 90.0,
        "metadata_validity": 85.0,
        "contextual_trust": 95.0
      },
      "document_forensics": {
        "tamper_risk_score": 44.3,
        "ela_anomaly_detected": false,
        "ela_max_divergence": 39.0,
        "noise_inconsistency_score": 100.0,
        "metadata_risk_score": 15.0,
        "metadata_software_detected": [],
        "compression_resave_detected": false,
        "text_boundary_anomaly": false,
        "findings": [
          "ELA compression distribution is largely uniform across document surface (Max Error: 39.0).",
          "Significant sensor noise variance discrepancy across image blocks (Ratio: 8.81x), suggesting composite image layers.",
          "Document image contains no camera EXIF metadata (typical of web download, screenshot, or stripped files)."
        ],
        "ela_heatmap_base64": null,
        "confidence_score": 95.0
      },
      "biometric_verification": {
        "biometric_match_confidence": 14.1,
        "liveness_risk_score": 10.0,
        "passive_liveness_verdict": "Likely Authentic Live Capture",
        "frequency_spectrum_anomaly": 3.78,
        "specular_glare_score": 0.0,
        "facial_boundary_blur_score": 5.0,
        "cosine_similarity": 0.306,
        "findings": [
          "Natural continuous radial frequency distribution in 2D FFT (High/Mid Ratio: 0.208, Peak: 3.8\u03c3).",
          "Low facial consistency between document avatar and selfie (Cosine: 0.306). Identity mismatch risk."
        ],
        "confidence_score": 84.0
      },
      "contextual_risk": {
        "context_risk_score": 5.0,
        "ip_risk_score": 5.0,
        "device_integrity_score": 95.0,
        "keystroke_anomaly_detected": false,
        "paste_anomaly_detected": false,
        "submission_speed_risk": 5.0,
        "synthetic_identity_flag": false,
        "findings": [
          "Standard residential/commercial ISP network telemetry (142.250.190.46).",
          "Client browser environment signature appears standard and non-emulated.",
          "Natural human keystroke biometric timing variance observed (64.5ms jitter)."
        ]
      },
      "audit_hash": "7ca79b6a5dac923b53a79e8fb53ce5b460f5e562ee06f3464749fe3ed3984685",
      "disclaimer": "AI-Assisted Assessment Notice: This evaluation is probabilistic evidence of digital trust and potential manipulation. It does not constitute 100% certainty. In accordance with ethical AI standards, high-stakes decisions require qualified human officer verification."
    },
    "reviewer_id": null,
    "reviewer_notes": null,
    "decision_timestamp": null,
    "document_image_url": "/data/synthetic_samples/elena_vance_id.jpg",
    "selfie_image_url": "/data/synthetic_samples/elena_vance_selfie.jpg"
  },
  {
    "case_id": "SYNTH-MARCUS-D346",
    "created_at": "2026-10-15 02:30:33Z",
    "applicant_name": "Marcus Thorne",
    "credential_type": "Driver License",
    "status": "PENDING",
    "assessment": {
      "case_id": "SYNTH-MARCUS-D346",
      "timestamp": "2026-10-15 02:30:33Z",
      "digital_trust_score": 74.7,
      "risk_tier": "MODERATE_RISK_REVIEW",
      "confidence_interval": {
        "ci_lower": 70.4,
        "ci_upper": 79.0,
        "margin": 4.3,
        "confidence_level": "95%",
        "formula": "\u03bc \u00b1 1.96 * SE"
      },
      "recommended_action": "Moderate risk indicators observed. Mandatory human officer review required before verification.",
      "human_review_required": true,
      "natural_language_explanation": "TrustX AI evaluation completed with an overall Digital Trust Score of 74.7/100, classifying this transaction under 'MODERATE RISK REVIEW'.\n\nModality synthesis indicates that the submitted credential document is flagged for potential tampering (risk: 44.3/100), while the biometric liveness inspection is consistent with facial match (12.7% confidence).\n\nNo critical tampering, spectral moir\u00e9, or synthetic identity ring anomalies were detected across primary inspection vectors.\n\nEthical AI Protocol: Moderate risk indicators observed. Mandatory human officer review required before verification. Under no circumstances should automated rejection or acceptance be executed without verified human officer oversight.",
      "waterfall_breakdown": [
        {
          "factor_name": "Base Verification Anchor",
          "category": "Baseline",
          "impact_value": 100.0,
          "cumulative_score": 100.0,
          "description": "Initial maximum theoretical trust ceiling before evidence evaluation."
        },
        {
          "factor_name": "Document Forensics Risk",
          "category": "Document Forensics",
          "impact_value": -15.5,
          "cumulative_score": 84.5,
          "description": "Weighted deduction (35% weight) from Error Level Analysis and noise variance testing."
        },
        {
          "factor_name": "Biometric Liveness Risk",
          "category": "Biometrics",
          "impact_value": -3.0,
          "cumulative_score": 81.5,
          "description": "Weighted deduction (30% weight) from 2D FFT presentation attack screening and face match."
        },
        {
          "factor_name": "Metadata Integrity Risk",
          "category": "Metadata",
          "impact_value": -2.2,
          "cumulative_score": 79.3,
          "description": "Weighted deduction (15% weight) from EXIF software signatures and hardware tags."
        },
        {
          "factor_name": "Contextual Dynamics Risk",
          "category": "Context & Behavior",
          "impact_value": -4.5,
          "cumulative_score": 74.8,
          "description": "Weighted deduction (20% weight) from network IP reputation, keystroke dynamics, and device integrity."
        }
      ],
      "radar_scores": {
        "document_authenticity": 55.7,
        "facial_consistency": 12.7,
        "liveness_integrity": 90.0,
        "metadata_validity": 85.0,
        "contextual_trust": 77.5
      },
      "document_forensics": {
        "tamper_risk_score": 44.3,
        "ela_anomaly_detected": false,
        "ela_max_divergence": 39.0,
        "noise_inconsistency_score": 100.0,
        "metadata_risk_score": 15.0,
        "metadata_software_detected": [],
        "compression_resave_detected": false,
        "text_boundary_anomaly": false,
        "findings": [
          "ELA compression distribution is largely uniform across document surface (Max Error: 39.0).",
          "Significant sensor noise variance discrepancy across image blocks (Ratio: 7.79x), suggesting composite image layers.",
          "Document image contains no camera EXIF metadata (typical of web download, screenshot, or stripped files)."
        ],
        "ela_heatmap_base64": null,
        "confidence_score": 95.0
      },
      "biometric_verification": {
        "biometric_match_confidence": 12.7,
        "liveness_risk_score": 10.0,
        "passive_liveness_verdict": "Likely Authentic Live Capture",
        "frequency_spectrum_anomaly": 3.83,
        "specular_glare_score": 0.0,
        "facial_boundary_blur_score": 5.0,
        "cosine_similarity": 0.296,
        "findings": [
          "Natural continuous radial frequency distribution in 2D FFT (High/Mid Ratio: 0.207, Peak: 3.8\u03c3).",
          "Low facial consistency between document avatar and selfie (Cosine: 0.296). Identity mismatch risk."
        ],
        "confidence_score": 84.0
      },
      "contextual_risk": {
        "context_risk_score": 22.5,
        "ip_risk_score": 5.0,
        "device_integrity_score": 95.0,
        "keystroke_anomaly_detected": false,
        "paste_anomaly_detected": true,
        "submission_speed_risk": 55.0,
        "synthetic_identity_flag": false,
        "findings": [
          "Standard residential/commercial ISP network telemetry (73.189.44.12).",
          "Client browser environment signature appears standard and non-emulated.",
          "Natural human keystroke biometric timing variance observed (42.0ms jitter).",
          "Direct clipboard paste event detected in primary identification field.",
          "Ultra-rapid form interaction duration (2.5s), suggestive of non-human velocity."
        ]
      },
      "audit_hash": "5d9bcd2b4d73bf6fbeb0e37cea7d4bfbd0cdad2a43236b468196ce915834db12",
      "disclaimer": "AI-Assisted Assessment Notice: This evaluation is probabilistic evidence of digital trust and potential manipulation. It does not constitute 100% certainty. In accordance with ethical AI standards, high-stakes decisions require qualified human officer verification."
    },
    "reviewer_id": null,
    "reviewer_notes": null,
    "decision_timestamp": null,
    "document_image_url": "/data/synthetic_samples/marcus_thorne_id.jpg",
    "selfie_image_url": "/data/synthetic_samples/marcus_thorne_selfie.jpg"
  },
  {
    "case_id": "SYNTH-ARIA-A5B7",
    "created_at": "2026-10-15 02:30:34Z",
    "applicant_name": "Aria Chen",
    "credential_type": "Passport",
    "status": "PENDING",
    "assessment": {
      "case_id": "SYNTH-ARIA-A5B7",
      "timestamp": "2026-10-15 02:30:34Z",
      "digital_trust_score": 72.9,
      "risk_tier": "MODERATE_RISK_REVIEW",
      "confidence_interval": {
        "ci_lower": 68.6,
        "ci_upper": 77.2,
        "margin": 4.3,
        "confidence_level": "95%",
        "formula": "\u03bc \u00b1 1.96 * SE"
      },
      "recommended_action": "Moderate risk indicators observed. Mandatory human officer review required before verification.",
      "human_review_required": true,
      "natural_language_explanation": "TrustX AI evaluation completed with an overall Digital Trust Score of 72.9/100, classifying this transaction under 'MODERATE RISK REVIEW'.\n\nModality synthesis indicates that the submitted credential document is flagged for potential tampering (risk: 44.3/100), while the biometric liveness inspection is consistent with facial match (17.0% confidence).\n\nNo critical tampering, spectral moir\u00e9, or synthetic identity ring anomalies were detected across primary inspection vectors.\n\nEthical AI Protocol: Moderate risk indicators observed. Mandatory human officer review required before verification. Under no circumstances should automated rejection or acceptance be executed without verified human officer oversight.",
      "waterfall_breakdown": [
        {
          "factor_name": "Base Verification Anchor",
          "category": "Baseline",
          "impact_value": 100.0,
          "cumulative_score": 100.0,
          "description": "Initial maximum theoretical trust ceiling before evidence evaluation."
        },
        {
          "factor_name": "Document Forensics Risk",
          "category": "Document Forensics",
          "impact_value": -15.5,
          "cumulative_score": 84.5,
          "description": "Weighted deduction (35% weight) from Error Level Analysis and noise variance testing."
        },
        {
          "factor_name": "Biometric Liveness Risk",
          "category": "Biometrics",
          "impact_value": -3.0,
          "cumulative_score": 81.5,
          "description": "Weighted deduction (30% weight) from 2D FFT presentation attack screening and face match."
        },
        {
          "factor_name": "Metadata Integrity Risk",
          "category": "Metadata",
          "impact_value": -2.2,
          "cumulative_score": 79.3,
          "description": "Weighted deduction (15% weight) from EXIF software signatures and hardware tags."
        },
        {
          "factor_name": "Contextual Dynamics Risk",
          "category": "Context & Behavior",
          "impact_value": -6.4,
          "cumulative_score": 72.9,
          "description": "Weighted deduction (20% weight) from network IP reputation, keystroke dynamics, and device integrity."
        }
      ],
      "radar_scores": {
        "document_authenticity": 55.7,
        "facial_consistency": 17.0,
        "liveness_integrity": 90.0,
        "metadata_validity": 85.0,
        "contextual_trust": 68.1
      },
      "document_forensics": {
        "tamper_risk_score": 44.3,
        "ela_anomaly_detected": false,
        "ela_max_divergence": 39.0,
        "noise_inconsistency_score": 100.0,
        "metadata_risk_score": 15.0,
        "metadata_software_detected": [],
        "compression_resave_detected": false,
        "text_boundary_anomaly": false,
        "findings": [
          "ELA compression distribution is largely uniform across document surface (Max Error: 39.0).",
          "Significant sensor noise variance discrepancy across image blocks (Ratio: 7.83x), suggesting composite image layers.",
          "Document image contains no camera EXIF metadata (typical of web download, screenshot, or stripped files)."
        ],
        "ela_heatmap_base64": null,
        "confidence_score": 95.0
      },
      "biometric_verification": {
        "biometric_match_confidence": 17.0,
        "liveness_risk_score": 10.0,
        "passive_liveness_verdict": "Likely Authentic Live Capture",
        "frequency_spectrum_anomaly": 3.74,
        "specular_glare_score": 13.1,
        "facial_boundary_blur_score": 5.0,
        "cosine_similarity": 0.328,
        "findings": [
          "Natural continuous radial frequency distribution in 2D FFT (High/Mid Ratio: 0.197, Peak: 3.7\u03c3).",
          "Low facial consistency between document avatar and selfie (Cosine: 0.328). Identity mismatch risk."
        ],
        "confidence_score": 84.0
      },
      "contextual_risk": {
        "context_risk_score": 31.9,
        "ip_risk_score": 82.0,
        "device_integrity_score": 95.0,
        "keystroke_anomaly_detected": false,
        "paste_anomaly_detected": false,
        "submission_speed_risk": 5.0,
        "synthetic_identity_flag": false,
        "findings": [
          "IP address (185.220.101.5) matches known Tor exit node / anonymous VPN proxy range.",
          "Client browser environment signature appears standard and non-emulated.",
          "Natural human keystroke biometric timing variance observed (18.2ms jitter)."
        ]
      },
      "audit_hash": "d70aa3e81f4c65c24ecb5f3ae93ce36c4522c5c69fdcbb0a20fb8d67eded6708",
      "disclaimer": "AI-Assisted Assessment Notice: This evaluation is probabilistic evidence of digital trust and potential manipulation. It does not constitute 100% certainty. In accordance with ethical AI standards, high-stakes decisions require qualified human officer verification."
    },
    "reviewer_id": null,
    "reviewer_notes": null,
    "decision_timestamp": null,
    "document_image_url": "/data/synthetic_samples/aria_chen_id.jpg",
    "selfie_image_url": "/data/synthetic_samples/aria_chen_selfie.jpg"
  },
  {
    "case_id": "SYNTH-VIKRAM-8F45",
    "created_at": "2026-10-15 02:30:34Z",
    "applicant_name": "Vikram Malhotra",
    "credential_type": "National ID",
    "status": "PENDING",
    "assessment": {
      "case_id": "SYNTH-VIKRAM-8F45",
      "timestamp": "2026-10-15 02:30:34Z",
      "digital_trust_score": 63.3,
      "risk_tier": "MODERATE_RISK_REVIEW",
      "confidence_interval": {
        "ci_lower": 59.0,
        "ci_upper": 67.6,
        "margin": 4.3,
        "confidence_level": "95%",
        "formula": "\u03bc \u00b1 1.96 * SE"
      },
      "recommended_action": "Moderate risk indicators observed. Mandatory human officer review required before verification.",
      "human_review_required": true,
      "natural_language_explanation": "TrustX AI evaluation completed with an overall Digital Trust Score of 63.3/100, classifying this transaction under 'MODERATE RISK REVIEW'.\n\nModality synthesis indicates that the submitted credential document is flagged for potential tampering (risk: 41.0/100), while the biometric liveness inspection is consistent with facial match (9.2% confidence).\n\nNo critical tampering, spectral moir\u00e9, or synthetic identity ring anomalies were detected across primary inspection vectors.\n\nEthical AI Protocol: Moderate risk indicators observed. Mandatory human officer review required before verification. Under no circumstances should automated rejection or acceptance be executed without verified human officer oversight.",
      "waterfall_breakdown": [
        {
          "factor_name": "Base Verification Anchor",
          "category": "Baseline",
          "impact_value": 100.0,
          "cumulative_score": 100.0,
          "description": "Initial maximum theoretical trust ceiling before evidence evaluation."
        },
        {
          "factor_name": "Document Forensics Risk",
          "category": "Document Forensics",
          "impact_value": -14.3,
          "cumulative_score": 85.7,
          "description": "Weighted deduction (35% weight) from Error Level Analysis and noise variance testing."
        },
        {
          "factor_name": "Biometric Liveness Risk",
          "category": "Biometrics",
          "impact_value": -3.0,
          "cumulative_score": 82.7,
          "description": "Weighted deduction (30% weight) from 2D FFT presentation attack screening and face match."
        },
        {
          "factor_name": "Metadata Integrity Risk",
          "category": "Metadata",
          "impact_value": -2.2,
          "cumulative_score": 80.5,
          "description": "Weighted deduction (15% weight) from EXIF software signatures and hardware tags."
        },
        {
          "factor_name": "Contextual Dynamics Risk",
          "category": "Context & Behavior",
          "impact_value": -17.1,
          "cumulative_score": 63.4,
          "description": "Weighted deduction (20% weight) from network IP reputation, keystroke dynamics, and device integrity."
        }
      ],
      "radar_scores": {
        "document_authenticity": 59.0,
        "facial_consistency": 9.2,
        "liveness_integrity": 90.0,
        "metadata_validity": 85.0,
        "contextual_trust": 14.3
      },
      "document_forensics": {
        "tamper_risk_score": 41.0,
        "ela_anomaly_detected": false,
        "ela_max_divergence": 39.0,
        "noise_inconsistency_score": 87.3,
        "metadata_risk_score": 15.0,
        "metadata_software_detected": [],
        "compression_resave_detected": false,
        "text_boundary_anomaly": false,
        "findings": [
          "ELA compression distribution is largely uniform across document surface (Max Error: 39.0).",
          "Significant sensor noise variance discrepancy across image blocks (Ratio: 5.86x), suggesting composite image layers.",
          "Document image contains no camera EXIF metadata (typical of web download, screenshot, or stripped files)."
        ],
        "ela_heatmap_base64": null,
        "confidence_score": 95.0
      },
      "biometric_verification": {
        "biometric_match_confidence": 9.2,
        "liveness_risk_score": 10.0,
        "passive_liveness_verdict": "Likely Authentic Live Capture",
        "frequency_spectrum_anomaly": 4.09,
        "specular_glare_score": 0.0,
        "facial_boundary_blur_score": 5.0,
        "cosine_similarity": 0.269,
        "findings": [
          "Natural continuous radial frequency distribution in 2D FFT (High/Mid Ratio: 0.223, Peak: 4.1\u03c3).",
          "Low facial consistency between document avatar and selfie (Cosine: 0.269). Identity mismatch risk."
        ],
        "confidence_score": 84.0
      },
      "contextual_risk": {
        "context_risk_score": 85.7,
        "ip_risk_score": 82.0,
        "device_integrity_score": 15.0,
        "keystroke_anomaly_detected": true,
        "paste_anomaly_detected": true,
        "submission_speed_risk": 90.0,
        "synthetic_identity_flag": false,
        "findings": [
          "IP address (104.28.19.4) matches known Tor exit node / anonymous VPN proxy range.",
          "Automated headless browser signature detected in User-Agent: 'headless'.",
          "Sub-threshold keystroke variance (2.1ms jitter) resembles automated programmatic injection.",
          "Direct clipboard paste event detected in primary identification field.",
          "Ultra-rapid form interaction duration (2.5s), suggestive of non-human velocity."
        ]
      },
      "audit_hash": "ae9cf0f19075acd6ca61f38c5ccaf11a6a25fdb58333016fd64dc4ddf86994d8",
      "disclaimer": "AI-Assisted Assessment Notice: This evaluation is probabilistic evidence of digital trust and potential manipulation. It does not constitute 100% certainty. In accordance with ethical AI standards, high-stakes decisions require qualified human officer verification."
    },
    "reviewer_id": null,
    "reviewer_notes": null,
    "decision_timestamp": null,
    "document_image_url": "/data/synthetic_samples/vikram_malhotra_id.jpg",
    "selfie_image_url": "/data/synthetic_samples/vikram_malhotra_selfie.jpg"
  },
  {
    "case_id": "SYNTH-ELENA-6E69",
    "created_at": "2026-10-15 02:31:58Z",
    "applicant_name": "Elena Vance",
    "credential_type": "National ID",
    "status": "PENDING",
    "assessment": {
      "case_id": "SYNTH-ELENA-6E69",
      "timestamp": "2026-10-15 02:31:58Z",
      "digital_trust_score": 78.2,
      "risk_tier": "MODERATE_RISK_REVIEW",
      "confidence_interval": {
        "ci_lower": 73.9,
        "ci_upper": 82.5,
        "margin": 4.3,
        "confidence_level": "95%",
        "formula": "\u03bc \u00b1 1.96 * SE"
      },
      "recommended_action": "Moderate risk indicators observed. Mandatory human officer review required before verification.",
      "human_review_required": true,
      "natural_language_explanation": "TrustX AI evaluation completed with an overall Digital Trust Score of 78.2/100, classifying this transaction under 'MODERATE RISK REVIEW'.\n\nModality synthesis indicates that the submitted credential document is flagged for potential tampering (risk: 44.3/100), while the biometric liveness inspection is consistent with facial match (15.6% confidence).\n\nNo critical tampering, spectral moir\u00e9, or synthetic identity ring anomalies were detected across primary inspection vectors.\n\nEthical AI Protocol: Moderate risk indicators observed. Mandatory human officer review required before verification. Under no circumstances should automated rejection or acceptance be executed without verified human officer oversight.",
      "waterfall_breakdown": [
        {
          "factor_name": "Base Verification Anchor",
          "category": "Baseline",
          "impact_value": 100.0,
          "cumulative_score": 100.0,
          "description": "Initial maximum theoretical trust ceiling before evidence evaluation."
        },
        {
          "factor_name": "Document Forensics Risk",
          "category": "Document Forensics",
          "impact_value": -15.5,
          "cumulative_score": 84.5,
          "description": "Weighted deduction (35% weight) from Error Level Analysis and noise variance testing."
        },
        {
          "factor_name": "Biometric Liveness Risk",
          "category": "Biometrics",
          "impact_value": -3.0,
          "cumulative_score": 81.5,
          "description": "Weighted deduction (30% weight) from 2D FFT presentation attack screening and face match."
        },
        {
          "factor_name": "Metadata Integrity Risk",
          "category": "Metadata",
          "impact_value": -2.2,
          "cumulative_score": 79.3,
          "description": "Weighted deduction (15% weight) from EXIF software signatures and hardware tags."
        },
        {
          "factor_name": "Contextual Dynamics Risk",
          "category": "Context & Behavior",
          "impact_value": -1.0,
          "cumulative_score": 78.3,
          "description": "Weighted deduction (20% weight) from network IP reputation, keystroke dynamics, and device integrity."
        }
      ],
      "radar_scores": {
        "document_authenticity": 55.7,
        "facial_consistency": 15.6,
        "liveness_integrity": 90.0,
        "metadata_validity": 85.0,
        "contextual_trust": 95.0
      },
      "document_forensics": {
        "tamper_risk_score": 44.3,
        "ela_anomaly_detected": false,
        "ela_max_divergence": 39.0,
        "noise_inconsistency_score": 100.0,
        "metadata_risk_score": 15.0,
        "metadata_software_detected": [],
        "compression_resave_detected": false,
        "text_boundary_anomaly": false,
        "findings": [
          "ELA compression distribution is largely uniform across document surface (Max Error: 39.0).",
          "Significant sensor noise variance discrepancy across image blocks (Ratio: 8.81x), suggesting composite image layers.",
          "Document image contains no camera EXIF metadata (typical of web download, screenshot, or stripped files)."
        ],
        "ela_heatmap_base64": null,
        "confidence_score": 95.0
      },
      "biometric_verification": {
        "biometric_match_confidence": 15.6,
        "liveness_risk_score": 10.0,
        "passive_liveness_verdict": "Likely Authentic Live Capture",
        "frequency_spectrum_anomaly": 3.67,
        "specular_glare_score": 0.0,
        "facial_boundary_blur_score": 5.0,
        "cosine_similarity": 0.317,
        "findings": [
          "Natural continuous radial frequency distribution in 2D FFT (High/Mid Ratio: 0.207, Peak: 3.7\u03c3).",
          "Low facial consistency between document avatar and selfie (Cosine: 0.317). Identity mismatch risk."
        ],
        "confidence_score": 84.0
      },
      "contextual_risk": {
        "context_risk_score": 5.0,
        "ip_risk_score": 5.0,
        "device_integrity_score": 95.0,
        "keystroke_anomaly_detected": false,
        "paste_anomaly_detected": false,
        "submission_speed_risk": 5.0,
        "synthetic_identity_flag": false,
        "findings": [
          "Standard residential/commercial ISP network telemetry (142.250.190.46).",
          "Client browser environment signature appears standard and non-emulated.",
          "Natural human keystroke biometric timing variance observed (64.5ms jitter)."
        ]
      },
      "audit_hash": "3a4252d1281a4a73e8ce8f408362ecb801fa9d5f9775420726a048baa554f3a4",
      "disclaimer": "AI-Assisted Assessment Notice: This evaluation is probabilistic evidence of digital trust and potential manipulation. It does not constitute 100% certainty. In accordance with ethical AI standards, high-stakes decisions require qualified human officer verification."
    },
    "reviewer_id": null,
    "reviewer_notes": null,
    "decision_timestamp": null,
    "document_image_url": "/data/synthetic_samples/elena_vance_id.jpg",
    "selfie_image_url": "/data/synthetic_samples/elena_vance_selfie.jpg"
  },
  {
    "case_id": "SYNTH-MARCUS-D69F",
    "created_at": "2026-10-15 02:31:58Z",
    "applicant_name": "Marcus Thorne",
    "credential_type": "Driver License",
    "status": "PENDING",
    "assessment": {
      "case_id": "SYNTH-MARCUS-D69F",
      "timestamp": "2026-10-15 02:31:58Z",
      "digital_trust_score": 74.7,
      "risk_tier": "MODERATE_RISK_REVIEW",
      "confidence_interval": {
        "ci_lower": 70.4,
        "ci_upper": 79.0,
        "margin": 4.3,
        "confidence_level": "95%",
        "formula": "\u03bc \u00b1 1.96 * SE"
      },
      "recommended_action": "Moderate risk indicators observed. Mandatory human officer review required before verification.",
      "human_review_required": true,
      "natural_language_explanation": "TrustX AI evaluation completed with an overall Digital Trust Score of 74.7/100, classifying this transaction under 'MODERATE RISK REVIEW'.\n\nModality synthesis indicates that the submitted credential document is flagged for potential tampering (risk: 44.3/100), while the biometric liveness inspection is consistent with facial match (12.6% confidence).\n\nNo critical tampering, spectral moir\u00e9, or synthetic identity ring anomalies were detected across primary inspection vectors.\n\nEthical AI Protocol: Moderate risk indicators observed. Mandatory human officer review required before verification. Under no circumstances should automated rejection or acceptance be executed without verified human officer oversight.",
      "waterfall_breakdown": [
        {
          "factor_name": "Base Verification Anchor",
          "category": "Baseline",
          "impact_value": 100.0,
          "cumulative_score": 100.0,
          "description": "Initial maximum theoretical trust ceiling before evidence evaluation."
        },
        {
          "factor_name": "Document Forensics Risk",
          "category": "Document Forensics",
          "impact_value": -15.5,
          "cumulative_score": 84.5,
          "description": "Weighted deduction (35% weight) from Error Level Analysis and noise variance testing."
        },
        {
          "factor_name": "Biometric Liveness Risk",
          "category": "Biometrics",
          "impact_value": -3.0,
          "cumulative_score": 81.5,
          "description": "Weighted deduction (30% weight) from 2D FFT presentation attack screening and face match."
        },
        {
          "factor_name": "Metadata Integrity Risk",
          "category": "Metadata",
          "impact_value": -2.2,
          "cumulative_score": 79.3,
          "description": "Weighted deduction (15% weight) from EXIF software signatures and hardware tags."
        },
        {
          "factor_name": "Contextual Dynamics Risk",
          "category": "Context & Behavior",
          "impact_value": -4.5,
          "cumulative_score": 74.8,
          "description": "Weighted deduction (20% weight) from network IP reputation, keystroke dynamics, and device integrity."
        }
      ],
      "radar_scores": {
        "document_authenticity": 55.7,
        "facial_consistency": 12.6,
        "liveness_integrity": 90.0,
        "metadata_validity": 85.0,
        "contextual_trust": 77.5
      },
      "document_forensics": {
        "tamper_risk_score": 44.3,
        "ela_anomaly_detected": false,
        "ela_max_divergence": 39.0,
        "noise_inconsistency_score": 100.0,
        "metadata_risk_score": 15.0,
        "metadata_software_detected": [],
        "compression_resave_detected": false,
        "text_boundary_anomaly": false,
        "findings": [
          "ELA compression distribution is largely uniform across document surface (Max Error: 39.0).",
          "Significant sensor noise variance discrepancy across image blocks (Ratio: 7.79x), suggesting composite image layers.",
          "Document image contains no camera EXIF metadata (typical of web download, screenshot, or stripped files)."
        ],
        "ela_heatmap_base64": null,
        "confidence_score": 95.0
      },
      "biometric_verification": {
        "biometric_match_confidence": 12.6,
        "liveness_risk_score": 10.0,
        "passive_liveness_verdict": "Likely Authentic Live Capture",
        "frequency_spectrum_anomaly": 3.88,
        "specular_glare_score": 0.0,
        "facial_boundary_blur_score": 5.0,
        "cosine_similarity": 0.294,
        "findings": [
          "Natural continuous radial frequency distribution in 2D FFT (High/Mid Ratio: 0.207, Peak: 3.9\u03c3).",
          "Low facial consistency between document avatar and selfie (Cosine: 0.294). Identity mismatch risk."
        ],
        "confidence_score": 84.0
      },
      "contextual_risk": {
        "context_risk_score": 22.5,
        "ip_risk_score": 5.0,
        "device_integrity_score": 95.0,
        "keystroke_anomaly_detected": false,
        "paste_anomaly_detected": true,
        "submission_speed_risk": 55.0,
        "synthetic_identity_flag": false,
        "findings": [
          "Standard residential/commercial ISP network telemetry (73.189.44.12).",
          "Client browser environment signature appears standard and non-emulated.",
          "Natural human keystroke biometric timing variance observed (42.0ms jitter).",
          "Direct clipboard paste event detected in primary identification field.",
          "Ultra-rapid form interaction duration (2.5s), suggestive of non-human velocity."
        ]
      },
      "audit_hash": "81204c86438b0245542d64d2c95476f9598edec8d13ffa2fe3b8c18130ba1ab4",
      "disclaimer": "AI-Assisted Assessment Notice: This evaluation is probabilistic evidence of digital trust and potential manipulation. It does not constitute 100% certainty. In accordance with ethical AI standards, high-stakes decisions require qualified human officer verification."
    },
    "reviewer_id": null,
    "reviewer_notes": null,
    "decision_timestamp": null,
    "document_image_url": "/data/synthetic_samples/marcus_thorne_id.jpg",
    "selfie_image_url": "/data/synthetic_samples/marcus_thorne_selfie.jpg"
  },
  {
    "case_id": "SYNTH-ARIA-EE74",
    "created_at": "2026-10-15 02:31:59Z",
    "applicant_name": "Aria Chen",
    "credential_type": "Passport",
    "status": "PENDING",
    "assessment": {
      "case_id": "SYNTH-ARIA-EE74",
      "timestamp": "2026-10-15 02:31:59Z",
      "digital_trust_score": 66.5,
      "risk_tier": "MODERATE_RISK_REVIEW",
      "confidence_interval": {
        "ci_lower": 62.2,
        "ci_upper": 70.8,
        "margin": 4.3,
        "confidence_level": "95%",
        "formula": "\u03bc \u00b1 1.96 * SE"
      },
      "recommended_action": "Moderate risk indicators observed. Mandatory human officer review required before verification.",
      "human_review_required": true,
      "natural_language_explanation": "TrustX AI evaluation completed with an overall Digital Trust Score of 66.5/100, classifying this transaction under 'MODERATE RISK REVIEW'.\n\nModality synthesis indicates that the submitted credential document is flagged for potential tampering (risk: 44.3/100), while the biometric liveness inspection is flagged for presentation attack (Likely Authentic Live Capture).\n\nNo critical tampering, spectral moir\u00e9, or synthetic identity ring anomalies were detected across primary inspection vectors.\n\nEthical AI Protocol: Moderate risk indicators observed. Mandatory human officer review required before verification. Under no circumstances should automated rejection or acceptance be executed without verified human officer oversight.",
      "waterfall_breakdown": [
        {
          "factor_name": "Base Verification Anchor",
          "category": "Baseline",
          "impact_value": 100.0,
          "cumulative_score": 100.0,
          "description": "Initial maximum theoretical trust ceiling before evidence evaluation."
        },
        {
          "factor_name": "Document Forensics Risk",
          "category": "Document Forensics",
          "impact_value": -15.5,
          "cumulative_score": 84.5,
          "description": "Weighted deduction (35% weight) from Error Level Analysis and noise variance testing."
        },
        {
          "factor_name": "Biometric Liveness Risk",
          "category": "Biometrics",
          "impact_value": -9.4,
          "cumulative_score": 75.1,
          "description": "Weighted deduction (30% weight) from 2D FFT presentation attack screening and face match."
        },
        {
          "factor_name": "Metadata Integrity Risk",
          "category": "Metadata",
          "impact_value": -2.2,
          "cumulative_score": 72.9,
          "description": "Weighted deduction (15% weight) from EXIF software signatures and hardware tags."
        },
        {
          "factor_name": "Contextual Dynamics Risk",
          "category": "Context & Behavior",
          "impact_value": -6.4,
          "cumulative_score": 66.5,
          "description": "Weighted deduction (20% weight) from network IP reputation, keystroke dynamics, and device integrity."
        }
      ],
      "radar_scores": {
        "document_authenticity": 55.7,
        "facial_consistency": 22.5,
        "liveness_integrity": 68.8,
        "metadata_validity": 85.0,
        "contextual_trust": 68.1
      },
      "document_forensics": {
        "tamper_risk_score": 44.3,
        "ela_anomaly_detected": false,
        "ela_max_divergence": 39.0,
        "noise_inconsistency_score": 100.0,
        "metadata_risk_score": 15.0,
        "metadata_software_detected": [],
        "compression_resave_detected": false,
        "text_boundary_anomaly": false,
        "findings": [
          "ELA compression distribution is largely uniform across document surface (Max Error: 39.0).",
          "Significant sensor noise variance discrepancy across image blocks (Ratio: 7.83x), suggesting composite image layers.",
          "Document image contains no camera EXIF metadata (typical of web download, screenshot, or stripped files)."
        ],
        "ela_heatmap_base64": null,
        "confidence_score": 95.0
      },
      "biometric_verification": {
        "biometric_match_confidence": 22.5,
        "liveness_risk_score": 31.2,
        "passive_liveness_verdict": "Likely Authentic Live Capture",
        "frequency_spectrum_anomaly": 4.17,
        "specular_glare_score": 31.2,
        "facial_boundary_blur_score": 0.0,
        "cosine_similarity": 0.369,
        "findings": [
          "Natural continuous radial frequency distribution in 2D FFT (High/Mid Ratio: 0.195, Peak: 4.2\u03c3).",
          "Unnatural specular reflection & high-luminance clipping detected (Score: 31.2).",
          "Low facial consistency between document avatar and selfie (Cosine: 0.369). Identity mismatch risk."
        ],
        "confidence_score": 84.0
      },
      "contextual_risk": {
        "context_risk_score": 31.9,
        "ip_risk_score": 82.0,
        "device_integrity_score": 95.0,
        "keystroke_anomaly_detected": false,
        "paste_anomaly_detected": false,
        "submission_speed_risk": 5.0,
        "synthetic_identity_flag": false,
        "findings": [
          "IP address (185.220.101.5) matches known Tor exit node / anonymous VPN proxy range.",
          "Client browser environment signature appears standard and non-emulated.",
          "Natural human keystroke biometric timing variance observed (18.2ms jitter)."
        ]
      },
      "audit_hash": "fd35ef37343c33265784b9c757ed29f6987959529d49830e9f22291e02521f1f",
      "disclaimer": "AI-Assisted Assessment Notice: This evaluation is probabilistic evidence of digital trust and potential manipulation. It does not constitute 100% certainty. In accordance with ethical AI standards, high-stakes decisions require qualified human officer verification."
    },
    "reviewer_id": null,
    "reviewer_notes": null,
    "decision_timestamp": null,
    "document_image_url": "/data/synthetic_samples/aria_chen_id.jpg",
    "selfie_image_url": "/data/synthetic_samples/aria_chen_selfie.jpg"
  }
];

export const INITIAL_MOCK_AUDIT_CHAIN: AuditBlock[] = [
  {
    "index": 122,
    "timestamp": 1792156586.5918877,
    "iso_time": "2026-10-16 13:16:26Z",
    "event_type": "COMPLIANCE_REPORT_GENERATED",
    "case_id": "REP-24DAA4CC",
    "payload_hash": "89b1f5aa23326dd15e152deccaabe750deb1edee8e8a9bd48c8aab9a1b97bfa6",
    "previous_hash": "60f56ebed4da9c0f4d910b5eb8aa6d1d074a133f7581d0567016dfbf525a91b7",
    "nonce": "ed7b228f62e47f0de7ac5fa32859ff5a",
    "block_hash": "0d17e0849e0e82858b0e30e52a5adbb26734bc16ee0386c8c482dac9dcdfcf01",
    "details": {
      "period": "Last 30 Days",
      "format": "JSON"
    }
  },
  {
    "index": 123,
    "timestamp": 1792156586.7894492,
    "iso_time": "2026-10-16 13:16:26Z",
    "event_type": "SUPPLEMENTAL_EVIDENCE_ATTACHED",
    "case_id": "CASE-A2257456",
    "payload_hash": "309084fb1cf3b2053f67baa58968dd59ab30cf58ef6cb3ea2150706e743c42d7",
    "previous_hash": "0d17e0849e0e82858b0e30e52a5adbb26734bc16ee0386c8c482dac9dcdfcf01",
    "nonce": "ba6ac1995c359f96f95e0034bdefc36d",
    "block_hash": "7e1115039c3d30a15044e39b33952db0f7ec5dd2220bc28f6989144ab326ef0f",
    "details": {
      "evidence_url": "/data/uploads/CASE-A2257456_evidence_252ee1.pdf",
      "file_size": 59
    }
  },
  {
    "index": 124,
    "timestamp": 1792156587.1487734,
    "iso_time": "2026-10-16 13:16:27Z",
    "event_type": "USER_LOGGED_IN",
    "case_id": "USR-ACHEN-9921",
    "payload_hash": "dc0202ca1ea5a5cfcd937ca6a7f032681aa72888e047ae82bc4830dbc7cae14b",
    "previous_hash": "7e1115039c3d30a15044e39b33952db0f7ec5dd2220bc28f6989144ab326ef0f",
    "nonce": "f3834fb7bb56ac83ea1fb2b992478108",
    "block_hash": "d55ff05c47f368408f4e8ef27c3a03f4d933d4bf550326fb49450488298bfe2b",
    "details": {
      "ip": "testclient",
      "remember_me": false
    }
  },
  {
    "index": 125,
    "timestamp": 1792156587.4777567,
    "iso_time": "2026-10-16 13:16:27Z",
    "event_type": "USER_LOGGED_IN",
    "case_id": "USR-ACHEN-9921",
    "payload_hash": "dc0202ca1ea5a5cfcd937ca6a7f032681aa72888e047ae82bc4830dbc7cae14b",
    "previous_hash": "d55ff05c47f368408f4e8ef27c3a03f4d933d4bf550326fb49450488298bfe2b",
    "nonce": "c4c75b326d549ab676509378ccaaf44c",
    "block_hash": "52f80479dfe2748c84f89bd3a0552915b6b0c464a6fb75c7d8f4f6fbda7d2692",
    "details": {
      "ip": "testclient",
      "remember_me": false
    }
  },
  {
    "index": 126,
    "timestamp": 1792156587.52802,
    "iso_time": "2026-10-16 13:16:27Z",
    "event_type": "PASSWORD_RESET_REQUESTED",
    "case_id": "officer.chen@trustx.ai",
    "payload_hash": "aa28511cf27c7936fc9b40ddf4adb4c4bbd512d0316a51b87cf4ee2d390f8f85",
    "previous_hash": "52f80479dfe2748c84f89bd3a0552915b6b0c464a6fb75c7d8f4f6fbda7d2692",
    "nonce": "38866f5dcfbcc08d9dfef22051a7d290",
    "block_hash": "37ae5fb558b9b101324ee59948e81090f4ce7c097a01c832ced4fc00b1ba7e5f",
    "details": {
      "ip": "testclient"
    }
  },
  {
    "index": 127,
    "timestamp": 1792156587.8521981,
    "iso_time": "2026-10-16 13:16:27Z",
    "event_type": "PASSWORD_RESET_COMPLETED",
    "case_id": "AUTH_RECOVERY",
    "payload_hash": "5459262139f616fe0f266665c4bed97d2a362316c50de6bf6047030ba41e4f1f",
    "previous_hash": "37ae5fb558b9b101324ee59948e81090f4ce7c097a01c832ced4fc00b1ba7e5f",
    "nonce": "9b88d3708de96a1c14d103cf69b5c4c3",
    "block_hash": "ac1a83c3a12f57476fc84fade33d44142ed401e32e822517835d10c66db8e987",
    "details": {
      "ip": "testclient"
    }
  },
  {
    "index": 128,
    "timestamp": 1792156588.1731026,
    "iso_time": "2026-10-16 13:16:28Z",
    "event_type": "USER_LOGGED_IN",
    "case_id": "USR-ACHEN-9921",
    "payload_hash": "dc0202ca1ea5a5cfcd937ca6a7f032681aa72888e047ae82bc4830dbc7cae14b",
    "previous_hash": "ac1a83c3a12f57476fc84fade33d44142ed401e32e822517835d10c66db8e987",
    "nonce": "0817cc44418383d1977d58d301df3f7b",
    "block_hash": "dfb4f8b56189a220d87411faccddbfbe07cfafab8ddc0d72c946bd6d15cb7f64",
    "details": {
      "ip": "testclient",
      "remember_me": false
    }
  },
  {
    "index": 129,
    "timestamp": 1792156588.1844208,
    "iso_time": "2026-10-16 13:16:28Z",
    "event_type": "PASSWORD_RESET_REQUESTED",
    "case_id": "officer.chen@trustx.ai",
    "payload_hash": "aa28511cf27c7936fc9b40ddf4adb4c4bbd512d0316a51b87cf4ee2d390f8f85",
    "previous_hash": "dfb4f8b56189a220d87411faccddbfbe07cfafab8ddc0d72c946bd6d15cb7f64",
    "nonce": "4eeed2c462f1887a804d237c92012726",
    "block_hash": "1d3b770fd6a60a4ac5072703718d8b0eea474ba67e8dedae9ed47d974c793216",
    "details": {
      "ip": "testclient"
    }
  },
  {
    "index": 130,
    "timestamp": 1792156588.507348,
    "iso_time": "2026-10-16 13:16:28Z",
    "event_type": "PASSWORD_RESET_COMPLETED",
    "case_id": "AUTH_RECOVERY",
    "payload_hash": "5459262139f616fe0f266665c4bed97d2a362316c50de6bf6047030ba41e4f1f",
    "previous_hash": "1d3b770fd6a60a4ac5072703718d8b0eea474ba67e8dedae9ed47d974c793216",
    "nonce": "8514d0942a24d87806f9e8b642c3a7e3",
    "block_hash": "822cb0083eae168c5d0bb13de8b106a6d2cc734639b8667850813b33fddaa669",
    "details": {
      "ip": "testclient"
    }
  },
  {
    "index": 131,
    "timestamp": 1792156588.8745594,
    "iso_time": "2026-10-16 13:16:28Z",
    "event_type": "DOCUMENT_FORENSIC_ANALYSIS",
    "case_id": "DOC-2AEAFE82",
    "payload_hash": "f75f7384f12953d9c422f3bfd82d2bc225a86d3e930694a17ae3147de7717bb9",
    "previous_hash": "822cb0083eae168c5d0bb13de8b106a6d2cc734639b8667850813b33fddaa669",
    "nonce": "40d2f1be3fd9b9dfeba5a502a9e3c0d0",
    "block_hash": "81c3fd8e5c952754aec7fe0e5cba8dc769c2b69f6163146cd6d29952e36f90d9",
    "details": {
      "submitted_by": "officer.chen@trustx.ai",
      "file_size": 6104
    }
  }
];

export const MOCK_SYNTHETIC_PERSONAS: SyntheticPersona[] = [
  {
    "persona_id": "persona-1-authentic",
    "name": "Elena Vance",
    "doc_type": "National ID",
    "scenario_title": "Authentic Citizen Identity (Low Risk Baseline)",
    "scenario_description": "Legitimate applicant with genuine physical credential, natural biometric selfie, residential IP, and human keystroke cadence.",
    "intended_risk_tier": "LOW_RISK_FAST_TRACK",
    "expected_findings": [
      "Uniform ELA compression error distribution across credential surface",
      "Natural continuous radial frequency distribution in 2D FFT spectrum",
      "Standard residential ISP telemetry and human typing jitter"
    ],
    "doc_image_file": "elena_vance_id.jpg",
    "selfie_image_file": "elena_vance_selfie.jpg",
    "ip_address": "142.250.190.46",
    "user_agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "simulated_keystroke_jitter": 64.5,
    "is_pasted": false
  },
  {
    "persona_id": "persona-2-tampered-doc",
    "name": "Marcus Thorne",
    "doc_type": "Driver License",
    "scenario_title": "Document Splicing & Date Manipulation (Tamper Detection)",
    "scenario_description": "Applicant modified credential date of birth using digital editing software, producing localized compression error divergence.",
    "intended_risk_tier": "MODERATE_RISK_REVIEW",
    "expected_findings": [
      "High localized compression variance detected in ELA around modified text",
      "Laplacian noise variance inconsistency across image blocks",
      "Clipboard paste event detected on credential field"
    ],
    "doc_image_file": "marcus_thorne_id.jpg",
    "selfie_image_file": "marcus_thorne_selfie.jpg",
    "ip_address": "73.189.44.12",
    "user_agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
    "simulated_keystroke_jitter": 42.0,
    "is_pasted": true
  },
  {
    "persona_id": "persona-3-screen-spoof",
    "name": "Aria Chen",
    "doc_type": "Passport",
    "scenario_title": "Screen Replay Spoof (Biometric Liveness Attack)",
    "scenario_description": "Attacker presenting high-resolution tablet screen display of authentic passport holder to spoof biometric liveness.",
    "intended_risk_tier": "HIGH_RISK_FLAG",
    "expected_findings": [
      "Prominent moire interference frequency peaks in 2D FFT spectrum",
      "Specular display reflection artifact detected across facial plane",
      "Suspicious VPN datacenter IP and rapid automated keystroke cadence"
    ],
    "doc_image_file": "aria_chen_id.jpg",
    "selfie_image_file": "aria_chen_selfie.jpg",
    "ip_address": "185.220.101.5",
    "user_agent": "Mozilla/5.0 (X11; Linux x86_64; rv:109.0) Gecko/20100101 Firefox/115.0",
    "simulated_keystroke_jitter": 12.3,
    "is_pasted": false
  },
  {
    "persona_id": "persona-4-synthetic-injection",
    "name": "Vikram Malhotra",
    "doc_type": "National ID",
    "scenario_title": "Critical Synthetic Injection & Multi-Vector Attack",
    "scenario_description": "Sophisticated multi-vector identity fraud combining AI-generated synthetic face swap, altered ID fonts, Tor exit node, and programmatic pasting.",
    "intended_risk_tier": "CRITICAL_ANOMALY",
    "expected_findings": [
      "Severe ELA discontinuity and ghost boundary artifacts on ID card",
      "GAN biometric generator fingerprint detected on portrait face boundary",
      "Zero natural keystroke hesitation and known Tor exit node IP"
    ],
    "doc_image_file": "vikram_malhotra_id.jpg",
    "selfie_image_file": "vikram_malhotra_selfie.jpg",
    "ip_address": "104.244.73.19",
    "user_agent": "Python-urllib/3.10 (Automated Ingestion Script)",
    "simulated_keystroke_jitter": 2.1,
    "is_pasted": true
  }
];
