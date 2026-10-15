import React, { useState } from 'react';
import { CaseRecord, ReviewAction, RiskTier } from '../types';
import { RadarChart } from './RadarChart';
import { WaterfallChart } from './WaterfallChart';
import {
  FileText,
  Fingerprint,
  CheckCircle,
  XCircle,
  AlertTriangle
} from './Icons';

interface CaseDetailModalProps {
  caseRecord: CaseRecord;
  onClose: () => void;
  onSubmitDecision: (
    caseId: string,
    decision: ReviewAction,
    reviewerId: string,
    reviewerNotes: string
  ) => Promise<void>;
}

export const CaseDetailModal: React.FC<CaseDetailModalProps> = ({
  caseRecord,
  onClose,
  onSubmitDecision
}) => {
  const [activeTab, setActiveTab] = useState<'forensics' | 'xai' | 'review' | 'audit'>('forensics');
  const [showElaHeatmap, setShowElaHeatmap] = useState(true);
  const [reviewerId, setReviewerId] = useState('OFFICER-DEMO-01');
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const { assessment } = caseRecord;
  const score = assessment.digital_trust_score;
  const ci = assessment.confidence_interval;

  const getTierColor = (tier: RiskTier) => {
    switch (tier) {
      case 'LOW_RISK_FAST_TRACK':
        return { bg: 'rgba(16, 185, 129, 0.15)', text: '#10b981', border: '#10b981' };
      case 'MODERATE_RISK_REVIEW':
        return { bg: 'rgba(56, 189, 248, 0.15)', text: '#38bdf8', border: '#38bdf8' };
      case 'HIGH_RISK_FLAG':
        return { bg: 'rgba(251, 191, 36, 0.15)', text: '#fbbf24', border: '#fbbf24' };
      case 'CRITICAL_ANOMALY':
        return { bg: 'rgba(244, 63, 94, 0.15)', text: '#f43f5e', border: '#f43f5e' };
    }
  };

  const getStatusBadge = (status: ReviewAction) => {
    switch (status) {
      case 'APPROVED':
        return { label: 'Approved', bg: '#064e3b', text: '#34d399' };
      case 'REJECTED':
        return { label: 'Rejected', bg: '#881337', text: '#f43f5e' };
      case 'ESCALATED':
        return { label: 'Escalated', bg: '#78350f', text: '#fbbf24' };
      default:
        return { label: 'Pending Review', bg: '#1e293b', text: '#94a3b8' };
    }
  };

  const tierStyle = getTierColor(assessment.risk_tier);
  const statusStyle = getStatusBadge(caseRecord.status);

  const handleDecisionSubmit = async (decision: ReviewAction) => {
    if (!reviewerNotes.trim()) {
      setDecisionError('Please enter reviewer notes explaining your decision.');
      return;
    }
    setDecisionError(null);
    setIsSubmitting(true);
    try {
      await onSubmitDecision(caseRecord.case_id, decision, reviewerId, reviewerNotes);
    } catch (err: any) {
      setDecisionError(err.message || 'Failed to submit review decision');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 50,
        padding: '20px'
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: '#0f172a',
          border: '1px solid #334155',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '1100px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
          overflow: 'hidden'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid #1e293b',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            backgroundColor: '#111827'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#f8fafc', margin: 0 }}>
                {caseRecord.applicant_name}
              </h2>
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  padding: '3px 10px',
                  borderRadius: '12px',
                  backgroundColor: statusStyle.bg,
                  color: statusStyle.text
                }}
              >
                {statusStyle.label}
              </span>
            </div>
            <div style={{ display: 'flex', gap: '16px', marginTop: '6px', fontSize: '13px', color: '#94a3b8' }}>
              <span>Case ID: <strong style={{ color: '#cbd5e1' }}>{caseRecord.case_id}</strong></span>
              <span>•</span>
              <span>Credential: <strong style={{ color: '#cbd5e1' }}>{caseRecord.credential_type}</strong></span>
              <span>•</span>
              <span>Created: <strong style={{ color: '#cbd5e1' }}>{caseRecord.created_at}</strong></span>
            </div>
          </div>

          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: '#94a3b8',
              fontSize: '24px',
              cursor: 'pointer',
              padding: '6px 12px',
              borderRadius: '8px'
            }}
          >
            ✕
          </button>
        </div>

        {/* Top Summary Banner */}
        <div
          style={{
            padding: '16px 24px',
            backgroundColor: '#1e293b',
            borderBottom: '1px solid #334155',
            display: 'grid',
            gridTemplateColumns: 'auto 1fr auto',
            gap: '24px',
            alignItems: 'center'
          }}
        >
          {/* Large Trust Score Metric */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '74px',
                height: '74px',
                borderRadius: '50%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                border: `3px solid ${tierStyle.border}`,
                backgroundColor: tierStyle.bg
              }}
            >
              <span style={{ fontSize: '22px', fontWeight: 800, color: tierStyle.text }}>
                {score.toFixed(1)}
              </span>
              <span style={{ fontSize: '9px', fontWeight: 700, color: '#94a3b8' }}>TRUST</span>
            </div>

            <div>
              <div
                style={{
                  display: 'inline-block',
                  fontSize: '12px',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: '6px',
                  backgroundColor: tierStyle.bg,
                  color: tierStyle.text,
                  border: `1px solid ${tierStyle.border}`
                }}
              >
                {assessment.risk_tier.replace(/_/g, ' ')}
              </div>
              <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '4px' }}>
                95% CI: <strong style={{ color: '#38bdf8' }}>[{ci.ci_lower}, {ci.ci_upper}]</strong> (Margin: ±{ci.margin} pts)
              </div>
            </div>
          </div>

          {/* Recommended Action */}
          <div style={{ borderLeft: '1px solid #334155', paddingLeft: '20px' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#94a3b8', letterSpacing: '0.5px' }}>
              HITL Policy Recommendation
            </div>
            <div style={{ fontSize: '13px', color: '#f1f5f9', marginTop: '3px', fontWeight: 500 }}>
              {assessment.recommended_action}
            </div>
          </div>

          {/* Quick Tabs */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => setActiveTab('forensics')}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
                backgroundColor: activeTab === 'forensics' ? '#38bdf8' : '#0f172a',
                color: activeTab === 'forensics' ? '#0f172a' : '#cbd5e1'
              }}
            >
              Forensics
            </button>
            <button
              onClick={() => setActiveTab('xai')}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
                backgroundColor: activeTab === 'xai' ? '#38bdf8' : '#0f172a',
                color: activeTab === 'xai' ? '#0f172a' : '#cbd5e1'
              }}
            >
              XAI Waterfall
            </button>
            <button
              onClick={() => setActiveTab('review')}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
                backgroundColor: activeTab === 'review' ? '#38bdf8' : '#0f172a',
                color: activeTab === 'review' ? '#0f172a' : '#cbd5e1'
              }}
            >
              Review Station
            </button>
            <button
              onClick={() => setActiveTab('audit')}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
                backgroundColor: activeTab === 'audit' ? '#38bdf8' : '#0f172a',
                color: activeTab === 'audit' ? '#0f172a' : '#cbd5e1'
              }}
            >
              Audit Block
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div style={{ padding: '24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* TAB 1: FORENSICS & IMAGES */}
          {activeTab === 'forensics' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {/* Visual Inspectors Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                
                {/* Document & ELA Box */}
                <div style={{ backgroundColor: '#1e293b', borderRadius: '12px', border: '1px solid #334155', padding: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <FileText size={18} color="#38bdf8" />
                      <span style={{ fontWeight: 600, color: '#f8fafc', fontSize: '14px' }}>Document Forensic View</span>
                    </div>
                    {assessment.document_forensics.ela_heatmap_base64 && (
                      <button
                        onClick={() => setShowElaHeatmap(!showElaHeatmap)}
                        style={{
                          fontSize: '12px',
                          padding: '4px 10px',
                          borderRadius: '6px',
                          border: '1px solid #475569',
                          backgroundColor: showElaHeatmap ? '#0284c7' : '#0f172a',
                          color: '#f8fafc',
                          cursor: 'pointer'
                        }}
                      >
                        {showElaHeatmap ? 'Showing ELA Heatmap' : 'Show Original'}
                      </button>
                    )}
                  </div>

                  <div style={{ position: 'relative', height: '240px', backgroundColor: '#0f172a', borderRadius: '8px', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {showElaHeatmap && assessment.document_forensics.ela_heatmap_base64 ? (
                      <img
                        src={assessment.document_forensics.ela_heatmap_base64}
                        alt="ELA Heatmap"
                        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                      />
                    ) : caseRecord.document_image_url ? (
                      <img
                        src={caseRecord.document_image_url}
                        alt="Document Credential"
                        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                      />
                    ) : (
                      <span style={{ color: '#64748b', fontSize: '13px' }}>Document image not available</span>
                    )}
                  </div>

                  {/* Document Metrics */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '12px' }}>
                    <div style={{ backgroundColor: '#0f172a', padding: '8px', borderRadius: '6px', textAlign: 'center' }}>
                      <div style={{ fontSize: '11px', color: '#94a3b8' }}>Tamper Risk</div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: assessment.document_forensics.tamper_risk_score > 40 ? '#f43f5e' : '#10b981' }}>
                        {assessment.document_forensics.tamper_risk_score}%
                      </div>
                    </div>
                    <div style={{ backgroundColor: '#0f172a', padding: '8px', borderRadius: '6px', textAlign: 'center' }}>
                      <div style={{ fontSize: '11px', color: '#94a3b8' }}>ELA Max Div</div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: assessment.document_forensics.ela_anomaly_detected ? '#f43f5e' : '#38bdf8' }}>
                        {assessment.document_forensics.ela_max_divergence}
                      </div>
                    </div>
                    <div style={{ backgroundColor: '#0f172a', padding: '8px', borderRadius: '6px', textAlign: 'center' }}>
                      <div style={{ fontSize: '11px', color: '#94a3b8' }}>Noise Inconsistency</div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: assessment.document_forensics.noise_inconsistency_score > 30 ? '#fbbf24' : '#10b981' }}>
                        {assessment.document_forensics.noise_inconsistency_score}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Biometric & Selfie Box */}
                <div style={{ backgroundColor: '#1e293b', borderRadius: '12px', border: '1px solid #334155', padding: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Fingerprint size={18} color="#38bdf8" />
                      <span style={{ fontWeight: 600, color: '#f8fafc', fontSize: '14px' }}>Biometric Passive Liveness View</span>
                    </div>
                    <span
                      style={{
                        fontSize: '11px',
                        padding: '3px 8px',
                        borderRadius: '6px',
                        backgroundColor: assessment.biometric_verification.liveness_risk_score > 40 ? 'rgba(244, 63, 94, 0.2)' : 'rgba(16, 185, 129, 0.2)',
                        color: assessment.biometric_verification.liveness_risk_score > 40 ? '#f43f5e' : '#10b981',
                        fontWeight: 600
                      }}
                    >
                      {assessment.biometric_verification.passive_liveness_verdict}
                    </span>
                  </div>

                  <div style={{ position: 'relative', height: '240px', backgroundColor: '#0f172a', borderRadius: '8px', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {caseRecord.selfie_image_url ? (
                      <img
                        src={caseRecord.selfie_image_url}
                        alt="Selfie"
                        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                      />
                    ) : (
                      <span style={{ color: '#64748b', fontSize: '13px' }}>Selfie image not available</span>
                    )}
                  </div>

                  {/* Biometric Metrics */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '12px' }}>
                    <div style={{ backgroundColor: '#0f172a', padding: '8px', borderRadius: '6px', textAlign: 'center' }}>
                      <div style={{ fontSize: '11px', color: '#94a3b8' }}>Facial Match</div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: '#38bdf8' }}>
                        {assessment.biometric_verification.biometric_match_confidence}%
                      </div>
                    </div>
                    <div style={{ backgroundColor: '#0f172a', padding: '8px', borderRadius: '6px', textAlign: 'center' }}>
                      <div style={{ fontSize: '11px', color: '#94a3b8' }}>2D FFT Peak</div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: assessment.biometric_verification.frequency_spectrum_anomaly > 4.2 ? '#f43f5e' : '#10b981' }}>
                        {assessment.biometric_verification.frequency_spectrum_anomaly}σ
                      </div>
                    </div>
                    <div style={{ backgroundColor: '#0f172a', padding: '8px', borderRadius: '6px', textAlign: 'center' }}>
                      <div style={{ fontSize: '11px', color: '#94a3b8' }}>Specular Glare</div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: assessment.biometric_verification.specular_glare_score > 30 ? '#fbbf24' : '#10b981' }}>
                        {assessment.biometric_verification.specular_glare_score}
                      </div>
                    </div>
                  </div>
                </div>

              </div>

              {/* Multi-Modal Evidence Findings List */}
              <div style={{ backgroundColor: '#1e293b', borderRadius: '12px', border: '1px solid #334155', padding: '18px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#f8fafc', margin: '0 0 12px 0' }}>
                  Forensic Observation Logs by Modality
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
                  
                  {/* Document Findings */}
                  <div>
                    <h4 style={{ fontSize: '12px', textTransform: 'uppercase', color: '#38bdf8', margin: '0 0 8px 0', fontWeight: 700 }}>
                      Document Forensics ({assessment.document_forensics.findings.length})
                    </h4>
                    <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '12px', color: '#cbd5e1', lineHeight: '1.5' }}>
                      {assessment.document_forensics.findings.map((f, i) => (
                        <li key={i} style={{ marginBottom: '6px' }}>{f}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Biometric Findings */}
                  <div>
                    <h4 style={{ fontSize: '12px', textTransform: 'uppercase', color: '#38bdf8', margin: '0 0 8px 0', fontWeight: 700 }}>
                      Biometrics & Liveness ({assessment.biometric_verification.findings.length})
                    </h4>
                    <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '12px', color: '#cbd5e1', lineHeight: '1.5' }}>
                      {assessment.biometric_verification.findings.map((f, i) => (
                        <li key={i} style={{ marginBottom: '6px' }}>{f}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Contextual Findings */}
                  <div>
                    <h4 style={{ fontSize: '12px', textTransform: 'uppercase', color: '#38bdf8', margin: '0 0 8px 0', fontWeight: 700 }}>
                      Context & Behavior ({assessment.contextual_risk.findings.length})
                    </h4>
                    <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '12px', color: '#cbd5e1', lineHeight: '1.5' }}>
                      {assessment.contextual_risk.findings.map((f, i) => (
                        <li key={i} style={{ marginBottom: '6px' }}>{f}</li>
                      ))}
                    </ul>
                  </div>

                </div>
              </div>

              {/* Natural Language Explanation Box */}
              <div style={{ backgroundColor: '#0f172a', borderRadius: '12px', border: '1px solid #1e293b', padding: '18px' }}>
                <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#38bdf8', margin: '0 0 8px 0' }}>
                  Academic Viva Explanation (Synthesis Narrative)
                </h3>
                <div style={{ fontSize: '13px', color: '#cbd5e1', lineHeight: '1.6', whiteSpace: 'pre-line' }}>
                  {assessment.natural_language_explanation}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: XAI WATERFALL & RADAR */}
          {activeTab === 'xai' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '24px' }}>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#f8fafc', marginBottom: '14px' }}>
                  SHAP-Style Feature Contribution Waterfall
                </h3>
                <WaterfallChart items={assessment.waterfall_breakdown} finalScore={score} />
              </div>

              <div style={{ backgroundColor: '#1e293b', padding: '18px', borderRadius: '12px', border: '1px solid #334155' }}>
                <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#f8fafc', marginBottom: '14px', textAlign: 'center' }}>
                  5-Axis Multi-Modal Radar
                </h3>
                <RadarChart scores={assessment.radar_scores} size={300} />
              </div>
            </div>
          )}

          {/* TAB 3: REVIEW STATION */}
          {activeTab === 'review' && (
            <div style={{ backgroundColor: '#1e293b', padding: '24px', borderRadius: '12px', border: '1px solid #334155' }}>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#f8fafc', marginBottom: '8px' }}>
                Qualified Officer Review & Verification Action
              </h3>
              <p style={{ fontSize: '13px', color: '#94a3b8', marginBottom: '20px' }}>
                In strict adherence to ethical AI principles and the EU AI Act High-Risk Identity framework,
                high-stakes identity status decisions require verified human oversight.
              </p>

              {decisionError && (
                <div style={{ padding: '10px 14px', backgroundColor: 'rgba(244, 63, 94, 0.2)', border: '1px solid #f43f5e', borderRadius: '8px', color: '#f43f5e', fontSize: '13px', marginBottom: '16px' }}>
                  {decisionError}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '640px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
                    Officer / Reviewer Identifier
                  </label>
                  <input
                    type="text"
                    value={reviewerId}
                    onChange={(e) => setReviewerId(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      backgroundColor: '#0f172a',
                      border: '1px solid #475569',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '13px'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
                    Officer Verification Notes & Forensic Findings
                  </label>
                  <textarea
                    rows={4}
                    value={reviewerNotes}
                    onChange={(e) => setReviewerNotes(e.target.value)}
                    placeholder="Enter audit rationale, observed ELA anomalies, or verification corroboration..."
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      backgroundColor: '#0f172a',
                      border: '1px solid #475569',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '13px',
                      resize: 'vertical'
                    }}
                  />
                </div>

                <div style={{ display: 'flex', gap: '12px', marginTop: '10px' }}>
                  <button
                    disabled={isSubmitting}
                    onClick={() => handleDecisionSubmit('APPROVED')}
                    style={{
                      padding: '10px 20px',
                      borderRadius: '8px',
                      backgroundColor: '#10b981',
                      color: '#064e3b',
                      fontWeight: 700,
                      border: 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    <CheckCircle size={16} /> Approve Credential
                  </button>

                  <button
                    disabled={isSubmitting}
                    onClick={() => handleDecisionSubmit('REJECTED')}
                    style={{
                      padding: '10px 20px',
                      borderRadius: '8px',
                      backgroundColor: '#f43f5e',
                      color: '#881337',
                      fontWeight: 700,
                      border: 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    <XCircle size={16} /> Reject Submission
                  </button>

                  <button
                    disabled={isSubmitting}
                    onClick={() => handleDecisionSubmit('ESCALATED')}
                    style={{
                      padding: '10px 20px',
                      borderRadius: '8px',
                      backgroundColor: '#fbbf24',
                      color: '#78350f',
                      fontWeight: 700,
                      border: 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    <AlertTriangle size={16} /> Escalate to Fraud Unit
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: AUDIT BLOCK PROVENANCE */}
          {activeTab === 'audit' && (
            <div style={{ backgroundColor: '#1e293b', padding: '20px', borderRadius: '12px', border: '1px solid #334155' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#f8fafc', marginBottom: '14px' }}>
                Immutable Cryptographic Provenance Header
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', backgroundColor: '#0f172a', borderRadius: '6px' }}>
                  <span style={{ color: '#94a3b8' }}>Audit Block Hash (SHA-256):</span>
                  <code style={{ color: '#38bdf8' }}>{assessment.audit_hash}</code>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', backgroundColor: '#0f172a', borderRadius: '6px' }}>
                  <span style={{ color: '#94a3b8' }}>Associated Case ID:</span>
                  <code style={{ color: '#cbd5e1' }}>{caseRecord.case_id}</code>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', backgroundColor: '#0f172a', borderRadius: '6px' }}>
                  <span style={{ color: '#94a3b8' }}>Timestamp:</span>
                  <span style={{ color: '#cbd5e1' }}>{assessment.timestamp}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', backgroundColor: '#0f172a', borderRadius: '6px' }}>
                  <span style={{ color: '#94a3b8' }}>Review Status:</span>
                  <span style={{ color: statusStyle.text, fontWeight: 700 }}>{caseRecord.status}</span>
                </div>
                {caseRecord.reviewer_id && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', backgroundColor: '#0f172a', borderRadius: '6px' }}>
                    <span style={{ color: '#94a3b8' }}>Reviewer ID:</span>
                    <span style={{ color: '#cbd5e1' }}>{caseRecord.reviewer_id}</span>
                  </div>
                )}
                {caseRecord.reviewer_notes && (
                  <div style={{ padding: '8px 12px', backgroundColor: '#0f172a', borderRadius: '6px' }}>
                    <span style={{ color: '#94a3b8', display: 'block', marginBottom: '4px' }}>Reviewer Notes:</span>
                    <span style={{ color: '#f8fafc' }}>{caseRecord.reviewer_notes}</span>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
