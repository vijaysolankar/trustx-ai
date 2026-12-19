import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { CaseRecord, ReviewAction, IdentityVerificationResult, ToastMessage, AuditBlock } from '../../types';
import { attachEvidence, getCaseIdentityVerification, fetchAuditChain } from '../../api';
import { RadarChart } from '../ui/RadarChart';
import { WaterfallChart } from '../ui/WaterfallChart';
import { AuthenticatedImage } from '../ui/AuthenticatedImage';
import { TierBadge, StatusBadge, CaseQueueStatusPill, getCaseQueueStatus } from '../ui/StatusBadge';
import { LiquidTabs, SplitConfirm, MagneticSave, SplitDecisionAction } from '../motion';
import {
  FileText,
  ScanFace,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Database,
  Lock,
  Layers,
  ShieldCheck,
  Clock,
  Sparkles,
  RefreshCw,
  UploadCloud,
  FilePlus,
  X,
  Camera,
  Copy
} from 'lucide-react';

interface CaseDetailModalProps {
  caseRecord: CaseRecord;
  onClose: () => void;
  onSubmitDecision: (
    caseId: string,
    decision: ReviewAction,
    reviewerId: string,
    reviewerNotes: string
  ) => Promise<void>;
  onNotify?: (type: ToastMessage['type'], title: string, message: string) => void;
}

export const CaseDetailModal: React.FC<CaseDetailModalProps> = ({
  caseRecord,
  onClose,
  onSubmitDecision,
  onNotify
}) => {
  const [activeTab, setActiveTab] = useState<'identity' | 'forensics' | 'xai' | 'review' | 'evidence' | 'audit'>('identity');
  const [identityVer, setIdentityVer] = useState<IdentityVerificationResult | null>(
    caseRecord.identity_verification || caseRecord.assessment?.identity_verification || null
  );
  const [auditBlocks, setAuditBlocks] = useState<AuditBlock[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  useEffect(() => {
    if (!identityVer && caseRecord.case_id) {
      getCaseIdentityVerification(caseRecord.case_id)
        .then((res) => setIdentityVer(res))
        .catch(() => {});
    }
  }, [caseRecord.case_id, identityVer]);

  useEffect(() => {
    let mounted = true;
    setLoadingAudit(true);
    fetchAuditChain()
      .then((blocks) => {
        if (!mounted) return;
        const related = blocks.filter(
          (b) => b.case_id === caseRecord.case_id || b.event_type === 'GENESIS'
        );
        setAuditBlocks(related);
      })
      .catch(() => {
        if (mounted) setAuditBlocks([]);
      })
      .finally(() => {
        if (mounted) setLoadingAudit(false);
      });
    return () => {
      mounted = false;
    };
  }, [caseRecord.case_id, caseRecord.status]);

  // Modal accessibility, keyboard navigation, and background scroll lock
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    const scrollY = window.scrollY;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [onClose]);

  const [showElaHeatmap, setShowElaHeatmap] = useState(true);
  const [reviewerId, setReviewerId] = useState('OFFICER-DEMO-01');
  const [reviewerNotes, setReviewerNotes] = useState(() => {
    try {
      return localStorage.getItem(`trustx_case_notes_${caseRecord.case_id}`) || '';
    } catch {
      return '';
    }
  });
  const [notesSaved, setNotesSaved] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [decisionRecorded, setDecisionRecorded] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  // Supplemental Evidence Attachment State
  const [evidenceType, setEvidenceType] = useState('PROOF_OF_ADDRESS');
  const [evidenceDesc, setEvidenceDesc] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [isUploadingEvidence, setIsUploadingEvidence] = useState(false);
  const [evidenceSuccess, setEvidenceSuccess] = useState<any>(null);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);

  const { assessment } = caseRecord;
  const score = assessment.digital_trust_score;
  const ci = assessment.confidence_interval;
  const dtId =
    caseRecord.dt_id ||
    caseRecord.identity_verification?.dt_id ||
    `DT-${caseRecord.case_id.replace(/^CASE-/, '').slice(0, 4)}-${caseRecord.case_id.replace(/^CASE-/, '').slice(4, 8)}`;
  const queueStatus = getCaseQueueStatus(caseRecord);

  const handleDecisionSubmit = async (decision: ReviewAction, notesOverride?: string) => {
    const finalNotes = (notesOverride ?? reviewerNotes).trim();
    if (!finalNotes) {
      setDecisionError('Please enter reviewer adjudication remarks explaining your decision.');
      return;
    }
    setDecisionError(null);
    setDecisionRecorded(false);
    setIsSubmitting(true);
    try {
      await onSubmitDecision(caseRecord.case_id, decision, reviewerId, finalNotes);
      setDecisionRecorded(true);
    } catch (err: any) {
      setDecisionError(err.message || 'Failed to submit review decision');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveNotesDraft = () => {
    try {
      localStorage.setItem(`trustx_case_notes_${caseRecord.case_id}`, reviewerNotes);
      setNotesSaved(true);
      setTimeout(() => setNotesSaved(false), 2000);
    } catch {}
  };

  const handleSplitDecision = (action: SplitDecisionAction) => {
    if (action === 'REQUEST_EVIDENCE') {
      void handleDecisionSubmit('ESCALATED', `[Evidence Requested] ${reviewerNotes.trim()}`);
      return;
    }
    void handleDecisionSubmit(action);
  };

  const handleUploadEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evidenceFile) {
      setEvidenceError('Please select a file to attach as evidence.');
      return;
    }
    setIsUploadingEvidence(true);
    setEvidenceError(null);
    setEvidenceSuccess(null);
    try {
      const formData = new FormData();
      formData.append('file', evidenceFile);
      formData.append('evidence_type', evidenceType);
      formData.append('description', evidenceDesc);
      const res = await attachEvidence(caseRecord.case_id, formData);
      setEvidenceSuccess(res);
      if (onNotify) {
        onNotify(
          'success',
          'Evidence Attached',
          `Document "${evidenceFile.name}" cryptographically sealed to case ${caseRecord.case_id}.`
        );
      }
      setEvidenceFile(null);
      setEvidenceDesc('');
    } catch (err: any) {
      setEvidenceError(err.message || 'Failed to upload evidence');
      if (onNotify) {
        onNotify('error', 'Evidence Upload Failed', err.message || 'Failed to upload evidence');
      }
    } finally {
      setIsUploadingEvidence(false);
    }
  };

  // Build unified Audit Trail timeline entries
  const timelineEvents = [
    {
      id: 'intake',
      title: 'Applicant Intake & Multi-Modal Submission',
      timestamp: caseRecord.created_at,
      actor: caseRecord.applicant_name,
      badge: 'INTAKE_SUBMITTED',
      detail: `Credential (${caseRecord.credential_type}) submitted with biometric capture.`,
      hash: assessment.audit_hash
    },
    {
      id: 'assessment',
      title: 'Automated Forensic & OCR Cross-Check Synthesis',
      timestamp: assessment.timestamp || caseRecord.created_at,
      actor: 'TrustX Neural Fusion Engine',
      badge: queueStatus,
      detail: `Digital Trust Score ${score.toFixed(1)}/100 • ${assessment.recommended_action}`,
      hash: assessment.audit_hash
    },
    ...(caseRecord.decision_timestamp || caseRecord.reviewer_notes
      ? [
          {
            id: 'adjudication',
            title: `Reviewer Adjudication: ${caseRecord.status}`,
            timestamp: caseRecord.decision_timestamp || caseRecord.created_at,
            actor: caseRecord.reviewer_id || reviewerId,
            badge: caseRecord.status,
            detail: caseRecord.reviewer_notes || 'Reviewer sign-off sealed.',
            hash: assessment.audit_hash
          }
        ]
      : []),
    ...auditBlocks.map((blk) => ({
      id: `block-${blk.index}`,
      title: `Audit Ledger Block #${blk.index}: ${blk.event_type}`,
      timestamp: blk.iso_time,
      actor: `Nonce ${blk.nonce}`,
      badge: blk.event_type,
      detail: `Prev Hash: ${blk.previous_hash.slice(0, 20)}...`,
      hash: blk.block_hash
    }))
  ];

  const docForensics = assessment.document_forensics;
  const bioVer = assessment.biometric_verification;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-3 md:p-6 bg-slate-950/60 backdrop-blur-md overflow-hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="case-modal-applicant-name"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-5xl h-[100vh] h-[100dvh] sm:h-auto sm:max-h-[92vh] sm:max-h-[92dvh] bg-[var(--tx-surface)] rounded-none sm:rounded-3xl border-0 sm:border border-[var(--tx-border-strong)] shadow-2xl flex flex-col overflow-hidden my-auto relative"
      >
        {/* Modal Top Header */}
        <div className="p-4 sm:px-6 sm:py-3.5 border-b border-[var(--tx-border)] bg-transparent shrink-0 flex items-start justify-between gap-3 pt-[max(env(safe-area-inset-top,0px),1rem)]">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="case-modal-applicant-name"
                className="text-base sm:text-xl font-extrabold text-[var(--tx-text)] tracking-tight break-words"
              >
                {caseRecord.applicant_name}
              </h2>
              <div className="flex items-center gap-1.5 flex-wrap">
                <CaseQueueStatusPill status={queueStatus} size="sm" />
                <StatusBadge status={caseRecord.status} size="sm" />
                <TierBadge tier={assessment.risk_tier} size="sm" />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-1.5 text-xs text-[var(--tx-muted)]">
              <code className="font-mono font-bold text-[var(--tx-cta)] bg-[var(--tx-bg)] px-1.5 py-0.5 rounded border border-[var(--tx-border)] text-[11px] break-all select-all">
                {caseRecord.case_id}
              </code>
              <span>•</span>
              <div className="flex items-center gap-1 bg-[var(--tx-bg)] px-2 py-0.5 rounded border border-[var(--tx-border)] text-[var(--tx-text)] font-mono text-[11px] break-all select-all">
                <span className="text-[9px] text-[var(--tx-muted)] uppercase">DT ID:</span>
                <span className="font-bold">{dtId}</span>
              </div>
              <span>•</span>
              <span className="text-[var(--tx-text)] font-bold">{caseRecord.credential_type}</span>
              <span className="hidden sm:inline">•</span>
              <span className="text-[11px] text-[var(--tx-muted)] hidden sm:inline">{caseRecord.created_at}</span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] transition-all shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center focus:outline-none cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dedicated Score & Directive Summary Strip */}
        <div className="px-4 py-2.5 sm:px-6 sm:py-3 bg-[var(--tx-bg)] border-b border-[var(--tx-border)] shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)] shadow-sm shrink-0 flex flex-col items-center justify-center">
              <span className="text-base font-extrabold leading-none font-mono">
                {score.toFixed(1)}
              </span>
              <span className="text-[8px] font-bold uppercase mt-0.5">Trust</span>
            </div>

            <div>
              <div className="text-xs text-[var(--tx-text)] font-bold">
                Digital Trust Index: <span className="text-[var(--tx-cta)]">{score.toFixed(1)} / 100</span>
              </div>
              <div className="text-[11px] text-[var(--tx-muted)] font-mono mt-0.5">
                95% CI: <strong className="text-[var(--tx-text)]">[{ci.ci_lower}, {ci.ci_upper}]</strong> (±{ci.margin} pts)
              </div>
            </div>
          </div>

          <div className="sm:border-l border-[var(--tx-border)] sm:pl-4 text-xs max-w-md">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--tx-muted)] block">
              Ethical HITL Policy Directive
            </span>
            <p className="text-[var(--tx-text)] font-semibold mt-0.5 leading-snug">
              {assessment.recommended_action}
            </p>
          </div>
        </div>

        {/* Horizontal Touch-Scrollable Tab Strip */}
        <div className="px-3 sm:px-6 py-2 bg-transparent border-b border-[var(--tx-border)] shrink-0 overflow-x-auto no-scrollbar">
          <LiquidTabs
            layout="compact"
            layoutId={`case-tabs-${caseRecord.case_id}`}
            ariaLabel="Case detail sections"
            activeTab={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'identity', label: 'Identity & Fields' },
              { id: 'forensics', label: 'Forensics' },
              { id: 'xai', label: 'XAI Waterfall' },
              { id: 'review', label: 'Review Station' },
              { id: 'evidence', label: 'Evidence Upload' },
              { id: 'audit', label: 'Audit Hash' },
            ]}
          />
        </div>

        {/* Scrollable Modal Content */}
        <div className="p-4 md:p-6 overflow-y-auto overscroll-contain flex-1 space-y-5 bg-transparent">
          {/* TAB 0: TWO-PANE EVIDENCE + PLAIN-LANGUAGE WHY THIS SCORE + OCR DIFF */}
          {activeTab === 'identity' && (
            <div className="space-y-5">
              {/* Two-Pane Summary: Left = Evidence Preview, Right = Why This Score + Technical Details */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4" data-testid="case-two-pane-review">
                <div className="lg:col-span-5 p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[var(--tx-text)]">Submitted Evidence</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('forensics')}
                      className="text-[11px] font-bold text-[var(--tx-cta)] hover:underline cursor-pointer"
                    >
                      Inspect Full Forensics →
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="h-28 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] overflow-hidden flex items-center justify-center p-1.5">
                      {caseRecord.document_image_url ? (
                        <AuthenticatedImage
                          src={caseRecord.document_image_url}
                          alt="Uploaded identity document evidence"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] text-[var(--tx-muted)]">No ID image</span>
                      )}
                    </div>
                    <div className="h-28 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] overflow-hidden flex items-center justify-center p-1.5">
                      {caseRecord.selfie_image_url ? (
                        <AuthenticatedImage
                          src={caseRecord.selfie_image_url}
                          alt="Uploaded applicant selfie evidence"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] text-[var(--tx-muted)]">No selfie</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7 p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--tx-text)]">
                      Why this score?
                    </h3>
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
                      AI-assisted, human-decided
                    </span>
                  </div>
                  <p className="text-xs text-[var(--tx-text)] leading-relaxed bg-[var(--tx-surface)] p-3 rounded-xl border border-[var(--tx-border)]">
                    {assessment.natural_language_explanation}
                  </p>
                  <p className="text-[11px] text-[var(--tx-muted)]">
                    Notice: Forensic scores are heuristic indicators, not definitive proof. Final approval or escalation always requires human judgment.
                  </p>
                  <details className="rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] p-2.5 text-xs">
                    <summary className="font-bold text-[var(--tx-text)] cursor-pointer select-none">
                      Technical details (forensic signals &amp; confidence interval)
                    </summary>
                    <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
                      <div className="p-2 rounded-lg bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                        <span className="text-[10px] text-[var(--tx-muted)] block">95% CI</span>
                        <strong>[{ci.ci_lower}, {ci.ci_upper}]</strong>
                      </div>
                      <div className="p-2 rounded-lg bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                        <span className="text-[10px] text-[var(--tx-muted)] block">Tamper Risk</span>
                        <strong>{docForensics.tamper_risk_score}%</strong>
                      </div>
                      <div className="p-2 rounded-lg bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                        <span className="text-[10px] text-[var(--tx-muted)] block">ELA Max Div</span>
                        <strong>{docForensics.ela_max_divergence}</strong>
                      </div>
                      <div className="p-2 rounded-lg bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                        <span className="text-[10px] text-[var(--tx-muted)] block">Face Sim.</span>
                        <strong>{bioVer.cosine_similarity.toFixed(3)}</strong>
                      </div>
                    </div>
                  </details>
                </div>
              </div>

              {/* Forensic Advisory Indicator Card + Biometric Similarity Card */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Forensic Advisory Indicator Card */}
                <div
                  data-testid="forensic-advisory-card"
                  className="p-4 rounded-2xl bg-[var(--tx-bg)] border-2 border-[var(--tx-border)] space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--tx-text)] flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-[var(--tx-cta)]" />
                      Forensic Advisory Indicator
                    </span>
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border border-[var(--tx-border)] ${
                        docForensics.ela_anomaly_detected || docForensics.tamper_risk_score > 40
                          ? 'tx-badge-warning'
                          : 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
                      }`}
                    >
                      {docForensics.ela_anomaly_detected || docForensics.tamper_risk_score > 40
                        ? 'REVIEW_REQUIRED'
                        : 'CONSISTENT'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="text-[10px] text-[var(--tx-muted)] block">Tamper Risk</span>
                      <strong className="font-mono text-[var(--tx-text)]">{docForensics.tamper_risk_score}%</strong>
                    </div>
                    <div className="p-2 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="text-[10px] text-[var(--tx-muted)] block">ELA Divergence</span>
                      <strong className="font-mono text-[var(--tx-text)]">{docForensics.ela_max_divergence}</strong>
                    </div>
                    <div className="p-2 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="text-[10px] text-[var(--tx-muted)] block">Noise Ratio</span>
                      <strong className="font-mono text-[var(--tx-text)]">{docForensics.noise_inconsistency_score}</strong>
                    </div>
                  </div>

                  <p className="text-[11px] text-[var(--tx-text)] leading-relaxed bg-[var(--tx-surface)] p-2.5 rounded-xl border border-[var(--tx-border)]">
                    {assessment.natural_language_explanation}
                  </p>
                </div>

                {/* Biometric Similarity Card */}
                <div
                  data-testid="biometric-similarity-card"
                  className="p-4 rounded-2xl bg-[var(--tx-bg)] border-2 border-[var(--tx-border)] space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--tx-text)] flex items-center gap-1.5">
                      <ScanFace className="w-4 h-4 text-[var(--tx-cta)]" />
                      Biometric Similarity &amp; Liveness
                    </span>
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border border-[var(--tx-border)] ${
                        bioVer.liveness_risk_score > 40
                          ? 'tx-badge-warning'
                          : 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
                      }`}
                    >
                      {bioVer.passive_liveness_verdict}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="text-[10px] text-[var(--tx-muted)] block">Face Match</span>
                      <strong className="font-mono text-[var(--tx-cta)]">
                        {identityVer
                          ? `${identityVer.dimensions.face_similarity_score.toFixed(1)}%`
                          : `${bioVer.biometric_match_confidence}%`}
                      </strong>
                    </div>
                    <div className="p-2 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="text-[10px] text-[var(--tx-muted)] block">Cosine Sim.</span>
                      <strong className="font-mono text-[var(--tx-text)]">
                        {bioVer.cosine_similarity.toFixed(3)}
                      </strong>
                    </div>
                    <div className="p-2 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="text-[10px] text-[var(--tx-muted)] block">Liveness Risk</span>
                      <strong className="font-mono text-[var(--tx-text)]">{bioVer.liveness_risk_score}%</strong>
                    </div>
                  </div>

                  <div className="text-[11px] text-[var(--tx-muted)] bg-[var(--tx-surface)] p-2.5 rounded-xl border border-[var(--tx-border)]">
                    {bioVer.findings && bioVer.findings.length > 0
                      ? bioVer.findings[0]
                      : 'Facial embedding cosine similarity & 2D FFT passive liveness evaluated.'}
                  </div>
                </div>
              </div>

              {/* Side-by-Side Form vs. OCR Diff Table */}
              <div
                data-testid="ocr-comparison-table"
                className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--tx-border)] pb-2.5">
                  <span className="text-xs font-extrabold text-[var(--tx-text)] flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[var(--tx-cta)]" />
                    Side-by-Side Form vs. Document OCR Comparison
                  </span>
                  {identityVer ? (
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <span className="px-2 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
                        {identityVer.matched_fields_count} Matched
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)]">
                        {identityVer.mismatched_fields_count} Mismatched
                      </span>
                      {identityVer.inconclusive_fields_count > 0 && (
                        <span className="px-2 py-0.5 rounded-full tx-badge-warning">
                          {identityVer.inconclusive_fields_count} Inconclusive
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-[10px] px-2 py-0.5 rounded-full tx-badge-warning">
                      AWAITING CROSS-CHECK
                    </span>
                  )}
                </div>

                {identityVer ? (
                  <div className="overflow-x-auto rounded-xl border border-[var(--tx-border)]">
                    <table className="w-full text-left text-xs min-w-[640px] bg-[var(--tx-surface)]">
                      <thead>
                        <tr className="bg-[var(--tx-bg)] border-b border-[var(--tx-border)] text-[var(--tx-text)] font-bold text-[11px]">
                          <th className="py-2.5 px-3">Field Name</th>
                          <th className="py-2.5 px-3">Submitted Form Value</th>
                          <th className="py-2.5 px-3">Extracted OCR Value</th>
                          <th className="py-2.5 px-3 text-center">Diff Status</th>
                          <th className="py-2.5 px-3">Discrepancy Category</th>
                          <th className="py-2.5 px-3">Evidence Source</th>
                          <th className="py-2.5 px-3">Forensic Explanation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[color-mix(in_srgb,var(--tx-border)_35%,transparent)]">
                        {identityVer.field_results.map((item, idx) => (
                          <tr key={idx} className="hover:bg-[var(--tx-highlight)] transition-colors">
                            <td className="py-3 px-3 font-bold text-[var(--tx-text)] whitespace-nowrap">{item.field_name}</td>
                            <td className="py-3 px-3 font-mono text-[var(--tx-text)]">{item.expected_value}</td>
                            <td className="py-3 px-3 font-mono font-bold text-[var(--tx-text)]">
                              {item.observed_value || <span className="italic text-[var(--tx-muted)]">Not extracted</span>}
                            </td>
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border border-[var(--tx-border)] ${
                                  item.match_status === 'MATCH'
                                    ? 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
                                    : item.match_status === 'MISMATCH'
                                    ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                                    : 'tx-badge-warning'
                                }`}
                              >
                                {item.match_status}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-[11px] text-[var(--tx-muted)] whitespace-nowrap">
                              {item.discrepancy_type.replace(/_/g, ' ')}
                            </td>
                            <td className="py-3 px-3 text-[11px] text-[var(--tx-muted)] whitespace-nowrap font-mono">
                              {item.evidence_source}
                            </td>
                            <td className="py-3 px-3 text-[11px] text-[var(--tx-text)] max-w-xs leading-snug">
                              {item.explanation}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-[var(--tx-border)]">
                    <table className="w-full text-left text-xs bg-[var(--tx-surface)]">
                      <thead>
                        <tr className="bg-[var(--tx-bg)] border-b border-[var(--tx-border)] text-[var(--tx-text)] font-bold text-[11px]">
                          <th className="py-2.5 px-3">Field Name</th>
                          <th className="py-2.5 px-3">Submitted Form Value</th>
                          <th className="py-2.5 px-3">Extracted OCR Value</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[color-mix(in_srgb,var(--tx-border)_35%,transparent)]">
                        <tr className="hover:bg-[var(--tx-highlight)]">
                          <td className="py-2.5 px-3 font-bold text-[var(--tx-text)]">Applicant Name</td>
                          <td className="py-2.5 px-3 font-mono text-[var(--tx-text)]">{caseRecord.applicant_name}</td>
                          <td className="py-2.5 px-3 font-mono text-[var(--tx-muted)] italic">Pending OCR / Unavailable</td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] tx-badge-warning">UNAVAILABLE</span>
                          </td>
                        </tr>
                        <tr className="hover:bg-[var(--tx-highlight)]">
                          <td className="py-2.5 px-3 font-bold text-[var(--tx-text)]">Credential Type</td>
                          <td className="py-2.5 px-3 font-mono text-[var(--tx-text)]">{caseRecord.credential_type}</td>
                          <td className="py-2.5 px-3 font-mono text-[var(--tx-muted)] italic">Pending OCR / Unavailable</td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] tx-badge-warning">UNAVAILABLE</span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Five Separated Trust Dimensions if present */}
              {identityVer && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--tx-muted)] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[var(--tx-cta)]" />
                      The Five Distinct Verification Dimensions
                    </span>
                    <span className="text-[10px] text-[var(--tx-muted)]">Strict Separation Enforced</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-1.5">
                      <span className="text-[10px] font-bold text-[var(--tx-muted)] uppercase block">1. Face Similarity</span>
                      <div className="flex items-baseline justify-between">
                        <span className="text-lg font-black text-[var(--tx-text)] font-mono">
                          {identityVer.dimensions.face_similarity_score.toFixed(1)}%
                        </span>
                        <ScanFace className="w-4 h-4 text-[var(--tx-cta)]" />
                      </div>
                      <span className="text-[11px] font-bold text-[var(--tx-text)] block leading-tight">
                        {identityVer.dimensions.face_match_verdict}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-1.5">
                      <span className="text-[10px] font-bold text-[var(--tx-muted)] uppercase block">2. Passive Liveness</span>
                      <div className="flex items-baseline justify-between">
                        <span className="text-lg font-black text-[var(--tx-text)] font-mono">
                          {identityVer.dimensions.liveness_integrity_score.toFixed(1)}%
                        </span>
                        <Camera className="w-4 h-4 text-[var(--tx-cta)]" />
                      </div>
                      <span className="text-[11px] font-bold text-[var(--tx-text)] block leading-tight">
                        {identityVer.dimensions.liveness_verdict}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-1.5">
                      <span className="text-[10px] font-bold text-[var(--tx-muted)] uppercase block">3. Doc Authenticity</span>
                      <div className="flex items-baseline justify-between">
                        <span className="text-lg font-black text-[var(--tx-text)] font-mono">
                          {identityVer.dimensions.document_authenticity_score.toFixed(1)}%
                        </span>
                        <FileText className="w-4 h-4 text-[var(--tx-cta)]" />
                      </div>
                      <span className="text-[11px] font-bold text-[var(--tx-text)] block leading-tight">
                        {identityVer.dimensions.document_forensic_verdict}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-1.5">
                      <span className="text-[10px] font-bold text-[var(--tx-muted)] uppercase block">4. Field Consistency</span>
                      <div className="flex items-baseline justify-between">
                        <span className="text-lg font-black text-[var(--tx-text)] font-mono">
                          {identityVer.dimensions.cross_field_consistency_score.toFixed(1)}%
                        </span>
                        <Layers className="w-4 h-4 text-[var(--tx-cta)]" />
                      </div>
                      <span className="text-[11px] font-bold text-[var(--tx-text)] block leading-tight">
                        {identityVer.dimensions.consistency_verdict}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-1.5">
                      <span className="text-[10px] font-bold text-[var(--tx-muted)] uppercase block">5. Sovereign Attestation</span>
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs font-extrabold text-[var(--tx-text)]">
                          {identityVer.dimensions.authoritative_attestation_present ? 'VERIFIED' : 'UNAVAILABLE'}
                        </span>
                        <Lock className="w-4 h-4 text-[var(--tx-cta)]" />
                      </div>
                      <span className="text-[11px] font-medium text-[var(--tx-text)] block leading-tight truncate">
                        {identityVer.dimensions.authoritative_attestation_status}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Cross-Document Contradictions */}
              {identityVer?.contradictions && identityVer.contradictions.length > 0 && (
                <div className="p-4 rounded-2xl bg-[var(--tx-bg)] border-2 border-[var(--tx-cta)] space-y-3">
                  <div className="flex items-center gap-2 text-[var(--tx-text)] font-bold text-xs uppercase tracking-wide">
                    <AlertTriangle className="w-4 h-4 text-[var(--tx-cta)]" />
                    <span>Multi-Source Contradictions Detected ({identityVer.contradictions.length})</span>
                  </div>
                  <div className="space-y-2">
                    {identityVer.contradictions.map((c, i) => (
                      <div key={i} className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] text-xs space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong className="text-[var(--tx-text)] min-w-0">{c.field_name} Contradiction</strong>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--tx-cta)] text-[var(--tx-cta-text)] font-bold shrink-0">
                            {c.contradiction_severity}
                          </span>
                        </div>
                        <p className="text-[var(--tx-text)] text-[11px]">{c.detail}</p>
                        <div className="text-[10px] text-[var(--tx-muted)] flex flex-wrap gap-x-3 gap-y-1 pt-1">
                          <span>Source A: <strong>{c.source_a}</strong> ({c.value_a})</span>
                          <span>•</span>
                          <span>Source B: <strong>{c.source_b}</strong> ({c.value_b})</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Reviewer Adjudication Remarks Quick Section + Audit Trail Summary */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Inline Reviewer Adjudication Remarks Form */}
                <div
                  data-testid="reviewer-remarks-card"
                  className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--tx-text)] flex items-center gap-1.5 min-w-0">
                      <ShieldCheck className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
                      Reviewer Adjudication Remarks
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('review')}
                      className="text-[11px] font-bold text-[var(--tx-cta)] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      Open Full Review Station →
                    </button>
                  </div>

                  {decisionError && (
                    <div role="alert" className="p-2.5 rounded-xl bg-[var(--tx-surface)] border-2 border-[var(--tx-cta)] text-[var(--tx-text)] text-xs font-bold">
                      {decisionError}
                    </div>
                  )}

                  <textarea
                    rows={3}
                    value={reviewerNotes}
                    onChange={(e) => setReviewerNotes(e.target.value)}
                    placeholder="Enter reviewer adjudication remarks, OCR diff justification, or escalation rationale..."
                    className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                  />

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleDecisionSubmit('APPROVED')}
                      disabled={isSubmitting}
                      className="px-3 py-1.5 rounded-xl tx-btn-primary text-xs cursor-pointer disabled:opacity-50"
                    >
                      Approve &amp; Certify
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecisionSubmit('ESCALATED')}
                      disabled={isSubmitting}
                      className="px-3 py-1.5 rounded-xl tx-badge-warning text-xs cursor-pointer disabled:opacity-50"
                    >
                      Escalate
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecisionSubmit('REJECTED')}
                      disabled={isSubmitting}
                      className="px-3 py-1.5 rounded-xl bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] font-bold text-xs cursor-pointer disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                </div>

                {/* Inline Audit Trail Timeline */}
                <div
                  data-testid="audit-trail-timeline"
                  className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--tx-text)] flex items-center gap-1.5">
                      <Database className="w-4 h-4 text-[var(--tx-cta)]" />
                      Audit Trail Timeline
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('audit')}
                      className="text-[11px] font-bold text-[var(--tx-cta)] hover:underline cursor-pointer"
                    >
                      Full Ledger →
                    </button>
                  </div>

                  <div className="space-y-2.5 relative pl-4 border-l-2 border-[var(--tx-border)]">
                    {timelineEvents.slice(0, 4).map((ev) => (
                      <div key={ev.id} className="relative">
                        <span className="absolute -left-[22px] top-1 w-2.5 h-2.5 rounded-full bg-[var(--tx-cta)] border border-[var(--tx-border)]" />
                        <div className="p-2 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[11px]">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <strong className="text-[var(--tx-text)] min-w-0">{ev.title}</strong>
                            <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] shrink-0">
                              {ev.badge}
                            </span>
                          </div>
                          <p className="text-[var(--tx-muted)] mt-0.5">{ev.detail}</p>
                          <div className="text-[10px] font-mono text-[var(--tx-muted)] mt-1 flex flex-wrap items-center gap-2">
                            <Clock className="w-3 h-3" />
                            <span>{ev.timestamp}</span>
                            <span>•</span>
                            <span>{ev.actor}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: FORENSICS & IMAGES */}
          {activeTab === 'forensics' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--tx-text)] flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[var(--tx-cta)]" />
                      Document Forensic Specimen
                    </span>

                    {docForensics.ela_heatmap_base64 && (
                      <button
                        onClick={() => setShowElaHeatmap(!showElaHeatmap)}
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border border-[var(--tx-border)] transition-all cursor-pointer ${
                          showElaHeatmap
                            ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                            : 'bg-[var(--tx-surface)] text-[var(--tx-text)]'
                        }`}
                      >
                        {showElaHeatmap ? 'ELA Heatmap Active' : 'Show ELA Heatmap'}
                      </button>
                    )}
                  </div>

                  <div className="h-56 bg-[var(--tx-surface)] rounded-xl overflow-hidden flex items-center justify-center p-2 border border-[var(--tx-border)]">
                    {showElaHeatmap && docForensics.ela_heatmap_base64 ? (
                      <img
                        src={docForensics.ela_heatmap_base64}
                        alt="ELA Heatmap"
                        className="w-full h-full object-contain"
                      />
                    ) : caseRecord.document_image_url ? (
                      <AuthenticatedImage
                        src={caseRecord.document_image_url}
                        alt="Document Credential"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-[var(--tx-muted)]">Image not available</span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <div className="text-[10px] text-[var(--tx-muted)]">Tamper Risk</div>
                      <strong className="text-xs text-[var(--tx-text)] font-mono">
                        {docForensics.tamper_risk_score}%
                      </strong>
                    </div>
                    <div className="p-2 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <div className="text-[10px] text-[var(--tx-muted)]">ELA Max Div</div>
                      <strong className="text-xs text-[var(--tx-cta)] font-mono">
                        {docForensics.ela_max_divergence}
                      </strong>
                    </div>
                    <div className="p-2 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <div className="text-[10px] text-[var(--tx-muted)]">Noise Inconsistency</div>
                      <strong className="text-xs text-[var(--tx-text)] font-mono">
                        {docForensics.noise_inconsistency_score}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--tx-text)] flex items-center gap-2">
                      <ScanFace className="w-4 h-4 text-[var(--tx-cta)]" />
                      Biometric Passive Liveness View
                    </span>

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border border-[var(--tx-border)] ${
                        bioVer.liveness_risk_score > 40
                          ? 'tx-badge-warning'
                          : 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
                      }`}
                    >
                      {bioVer.passive_liveness_verdict}
                    </span>
                  </div>

                  <div className="h-56 bg-[var(--tx-surface)] rounded-xl overflow-hidden flex items-center justify-center p-2 border border-[var(--tx-border)]">
                    {caseRecord.selfie_image_url ? (
                      <AuthenticatedImage
                        src={caseRecord.selfie_image_url}
                        alt="Selfie"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-[var(--tx-muted)]">Portrait not available</span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <div className="text-[10px] text-[var(--tx-muted)]">Match Confidence</div>
                      <strong className="text-xs text-[var(--tx-cta)] font-mono">
                        {bioVer.biometric_match_confidence}%
                      </strong>
                    </div>
                    <div className="p-2 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <div className="text-[10px] text-[var(--tx-muted)]">Liveness Risk</div>
                      <strong className="text-xs text-[var(--tx-text)] font-mono">
                        {bioVer.liveness_risk_score}%
                      </strong>
                    </div>
                    <div className="p-2 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <div className="text-[10px] text-[var(--tx-muted)]">Cosine Distance</div>
                      <strong className="text-xs text-[var(--tx-text)] font-mono">
                        {bioVer.cosine_similarity.toFixed(3)}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--tx-muted)] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--tx-cta)]" />
                  Explainable AI (XAI) Synthesis
                </h4>
                <p className="text-xs text-[var(--tx-text)] leading-relaxed bg-[var(--tx-surface)] p-3 rounded-xl border border-[var(--tx-border)]">
                  {assessment.natural_language_explanation}
                </p>

                <div className="pt-2">
                  <span className="text-[11px] font-bold text-[var(--tx-muted)] block mb-1.5">
                    Engine Inspection Findings:
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                    {docForensics.findings.map((f, i) => (
                      <div key={i} className="flex items-start gap-2 p-2 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tx-cta)] shrink-0 mt-0.5" />
                        <span className="text-[var(--tx-text)] text-[11px]">{f}</span>
                      </div>
                    ))}
                    {bioVer.findings.map((f, i) => (
                      <div key={`bio-${i}`} className="flex items-start gap-2 p-2 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tx-cta)] shrink-0 mt-0.5" />
                        <span className="text-[var(--tx-text)] text-[11px]">{f}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: XAI WATERFALL & RADAR */}
          {activeTab === 'xai' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
                <div className="p-5 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex flex-col items-center">
                  <h4 className="text-xs font-bold text-[var(--tx-text)] uppercase tracking-wider mb-2">
                    Multi-Modal Trust Polygon
                  </h4>
                  <RadarChart scores={assessment.radar_scores} size={300} />
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--tx-muted)]">
                    Component Performance Matrix
                  </h4>
                  {Object.entries(assessment.radar_scores).map(([k, v]) => (
                    <div key={k} className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[var(--tx-text)] font-semibold capitalize">{k.replace(/_/g, ' ')}</span>
                        <strong className="text-[var(--tx-cta)] font-mono">{v}%</strong>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[var(--tx-surface)] border border-[var(--tx-border)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--tx-cta)]"
                          style={{ width: `${v}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                <h4 className="text-xs font-bold text-[var(--tx-text)] uppercase tracking-wider mb-4">
                  Factor Deduction Waterfall Breakdown (Starting 100 Pts)
                </h4>
                <WaterfallChart items={assessment.waterfall_breakdown} finalScore={score} />
              </div>
            </div>
          )}

          {/* TAB 3: HUMAN-IN-THE-LOOP REVIEW STATION */}
          {activeTab === 'review' && (
            <div className="max-w-2xl mx-auto space-y-5">
              <div className="p-5 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[var(--tx-cta)]" />
                  <h3 className="text-sm font-bold text-[var(--tx-text)]">
                    Officer Review Station &amp; Cryptographic Sign-Off
                  </h3>
                </div>

                {decisionError && (
                  <div role="alert" className="p-3 rounded-xl bg-[var(--tx-surface)] border-2 border-[var(--tx-cta)] text-[var(--tx-text)] font-bold text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-[var(--tx-cta)]" />
                    <span>{decisionError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[var(--tx-text)] mb-1">
                    Reviewing Officer ID
                  </label>
                  <input
                    type="text"
                    value={reviewerId}
                    onChange={(e) => setReviewerId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl glass-input font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--tx-text)] mb-1">
                    Reviewer Notes &amp; Forensic Rationale (Mandatory)
                  </label>
                  <textarea
                    rows={4}
                    value={reviewerNotes}
                    onChange={(e) => setReviewerNotes(e.target.value)}
                    placeholder="Document evidence findings, secondary authentication notes, or reason for escalation..."
                    className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                  />
                </div>

                {caseRecord.reviewer_notes && (
                  <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] text-xs text-[var(--tx-text)]">
                    <span className="font-bold block">Previous Decision Notes:</span>
                    <p className="mt-1">{caseRecord.reviewer_notes}</p>
                    <div className="text-[10px] text-[var(--tx-muted)] mt-1">
                      By {caseRecord.reviewer_id} at {caseRecord.decision_timestamp}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 sticky bottom-0 bg-[var(--tx-bg)] py-2 border-t border-[var(--tx-border)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <SplitConfirm
                      state={isSubmitting ? 'loading' : decisionRecorded ? 'success' : decisionError ? 'error' : 'idle'}
                      reason={reviewerNotes}
                      onDecide={handleSplitDecision}
                      statusText={decisionError || (decisionRecorded ? 'Decision sealed' : undefined)}
                    />
                    <button
                      type="button"
                      onClick={() => handleDecisionSubmit('REJECTED')}
                      disabled={isSubmitting}
                      className="min-h-[44px] px-4 py-2 rounded-full bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                    >
                      <XCircle className="w-4 h-4 text-[var(--tx-cta)]" />
                      <span>Reject Credential</span>
                    </button>
                  </div>
                  <MagneticSave
                    state={notesSaved ? 'success' : 'idle'}
                    onClick={handleSaveNotesDraft}
                    idleLabel="Save Notes"
                    savedLabel="Saved"
                    collectionTag="Case"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: SUPPLEMENTAL EVIDENCE UPLOAD & SEALING */}
          {activeTab === 'evidence' && (
            <div className="max-w-2xl mx-auto space-y-5">
              <div className="p-5 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-4">
                <div className="flex items-center gap-2">
                  <FilePlus className="w-5 h-5 text-[var(--tx-cta)]" />
                  <div>
                    <h3 className="text-sm font-bold text-[var(--tx-text)]">
                      Supplemental Evidence &amp; Chain of Custody
                    </h3>
                    <p className="text-[11px] text-[var(--tx-muted)]">
                      Attach secondary documents or notarized affidavits to Case {caseRecord.case_id}.
                      Uploads are stored in the secure evidence vault and sealed with an audit block hash.
                    </p>
                  </div>
                </div>

                {evidenceError && (
                  <div role="alert" className="p-3 rounded-xl bg-[var(--tx-surface)] border-2 border-[var(--tx-cta)] text-[var(--tx-text)] font-bold text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-[var(--tx-cta)]" />
                    <span>{evidenceError}</span>
                  </div>
                )}

                {evidenceSuccess && (
                  <div className="p-3.5 rounded-xl bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] text-xs space-y-1.5">
                    <div className="flex items-center gap-2 font-bold">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--tx-cta)]" />
                      <span>Evidence Successfully Sealed</span>
                    </div>
                    <div className="font-mono text-[11px] break-all">
                      Audit Block Hash: {evidenceSuccess.audit_block_hash}
                    </div>
                    <div className="text-[10px] font-bold">
                      File Saved: {evidenceSuccess.filename}
                    </div>
                  </div>
                )}

                <form onSubmit={handleUploadEvidence} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[var(--tx-text)] mb-1">
                      Evidence Classification
                    </label>
                    <select
                      value={evidenceType}
                      onChange={(e) => setEvidenceType(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                    >
                      <option value="PROOF_OF_ADDRESS">Proof of Address / Utility Bill</option>
                      <option value="PASSPORT_SECONDARY_PAGE">Passport Secondary Signature Page</option>
                      <option value="NOTARIZED_AFFIDAVIT">Notarized Legal Affidavit</option>
                      <option value="BIOMETRIC_SECONDARY_PORTRAIT">Secondary Biometric Portrait</option>
                      <option value="INSTITUTIONAL_ATTESTATION">Institutional Attestation Certificate</option>
                      <option value="OTHER">Other Forensic Document</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[var(--tx-text)] mb-1">
                      Select Evidence Document or Media File
                    </label>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          setEvidenceFile(e.target.files[0]);
                        }
                      }}
                      className="w-full min-w-0 overflow-hidden px-3 py-2 text-xs rounded-xl glass-input file:mr-3 file:py-1 file:px-2.5 file:rounded-lg file:border file:border-[var(--tx-border)] file:text-xs file:font-bold file:bg-[var(--tx-cta)] file:text-[var(--tx-cta-text)]"
                    />
                    {evidenceFile && (
                      <p className="text-[10px] text-[var(--tx-cta)] font-bold mt-1">
                        Ready to upload: {evidenceFile.name} ({(evidenceFile.size / 1024).toFixed(1)} KB)
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[var(--tx-text)] mb-1">
                      Officer Case Remarks &amp; Provenance
                    </label>
                    <textarea
                      rows={3}
                      value={evidenceDesc}
                      onChange={(e) => setEvidenceDesc(e.target.value)}
                      placeholder="Note origin of file, issuer, physical verification remarks, or chain-of-custody details..."
                      className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isUploadingEvidence || !evidenceFile}
                    className="w-full py-2.5 rounded-xl tx-btn-primary text-xs shadow-md flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {isUploadingEvidence ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Sealing Evidence into Audit Ledger...</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-4 h-4" />
                        <span>Attach &amp; Seal Supplemental Evidence</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 5: AUDIT TRAIL TIMELINE & CRYPTOGRAPHY */}
          {activeTab === 'audit' && (
            <div className="max-w-3xl mx-auto space-y-5">
              <div className="p-5 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[var(--tx-text)] text-sm font-bold">
                    <Database className="w-4 h-4 text-[var(--tx-cta)]" />
                    <span>Cryptographic Audit Trail Timeline</span>
                  </div>
                  {loadingAudit && <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--tx-cta)]" />}
                </div>

                {/* Vertical Audit Trail Timeline */}
                <div className="space-y-3 relative pl-5 border-l-2 border-[var(--tx-border)]">
                  {timelineEvents.map((ev) => (
                    <div key={ev.id} className="relative">
                      <span className="absolute -left-[27px] top-2 w-3 h-3 rounded-full bg-[var(--tx-cta)] border-2 border-[var(--tx-border)]" />
                      <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[var(--tx-text)]">{ev.title}</span>
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
                            {ev.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--tx-text)]">{ev.detail}</p>
                        <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-[var(--tx-muted)]">
                          <span>{ev.timestamp}</span>
                          <span>•</span>
                          <span>Actor: {ev.actor}</span>
                          <span>•</span>
                          <span className="text-[var(--tx-cta)] font-bold">Hash: {ev.hash.slice(0, 16)}...</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Primary SHA-256 Case Audit Hash */}
                <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] space-y-1 font-mono text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-[var(--tx-muted)] block">Case Audit Hash (SHA-256)</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (assessment.audit_hash) {
                          navigator.clipboard.writeText(assessment.audit_hash);
                          if (onNotify) {
                            onNotify('info', 'Audit Hash Copied', 'SHA-256 case fingerprint copied to clipboard.');
                          }
                        }
                      }}
                      className="p-1 rounded bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] transition-colors flex items-center gap-1 text-[10px] cursor-pointer"
                      title="Copy SHA-256 Hash"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  </div>
                  <span className="text-[var(--tx-cta)] font-bold break-all text-xs font-mono">{assessment.audit_hash}</span>
                </div>

                <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] space-y-1">
                  <span className="text-[10px] text-[var(--tx-muted)] font-bold block">Compliance Disclaimer</span>
                  <p className="font-sans text-[var(--tx-text)] text-[11px] leading-relaxed">
                    {assessment.disclaimer}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Decision Footer */}
        <div
          data-testid="sticky-decision-bar"
          className="p-3.5 sm:px-6 sm:py-3 border-t border-[var(--tx-border)] bg-[var(--tx-surface)] shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[var(--tx-muted)] pb-[max(env(safe-area-inset-bottom,0px),0.85rem)]"
        >
          <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center gap-2">
            <label htmlFor="sticky-decision-reason" className="sr-only">
              Decision reason (required)
            </label>
            <input
              id="sticky-decision-reason"
              type="text"
              value={reviewerNotes}
              onChange={(e) => setReviewerNotes(e.target.value)}
              placeholder="Enter required decision rationale before sealing..."
              className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border-strong)] text-xs text-[var(--tx-text)] placeholder:text-[var(--tx-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tx-cta)]"
            />
            <SplitConfirm
              state={isSubmitting ? 'loading' : decisionRecorded ? 'success' : decisionError ? 'error' : 'idle'}
              reason={reviewerNotes}
              onDecide={handleSplitDecision}
              statusText={decisionError || (decisionRecorded ? 'Decision sealed' : undefined)}
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] transition-all min-h-[44px] flex items-center justify-center cursor-pointer shrink-0"
          >
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
