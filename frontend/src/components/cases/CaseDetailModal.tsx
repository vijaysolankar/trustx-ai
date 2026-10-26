import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CaseRecord, ReviewAction, RiskTier, IdentityVerificationResult, ToastMessage } from '../../types';
import { attachEvidence, getCaseIdentityVerification } from '../../api';
import { RadarChart } from '../ui/RadarChart';
import { WaterfallChart } from '../ui/WaterfallChart';
import { TierBadge, StatusBadge } from '../ui/StatusBadge';
import { GlassCard } from '../ui/GlassCard';
import {
  FileText,
  ScanFace,
  Eye,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Database,
  Lock,
  Layers,
  ArrowRight,
  ShieldCheck,
  ShieldAlert,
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

  useEffect(() => {
    if (!identityVer && caseRecord.case_id) {
      getCaseIdentityVerification(caseRecord.case_id)
        .then((res) => setIdentityVer(res))
        .catch(() => {});
    }
  }, [caseRecord.case_id]);

  // Modal accessibility, keyboard navigation, and background scroll lock
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    // Save and lock scroll position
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
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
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

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-3 md:p-6 bg-black/80 backdrop-blur-md overflow-hidden"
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
        className="w-full sm:max-w-5xl h-[100vh] h-[100dvh] sm:h-auto sm:max-h-[92vh] sm:max-h-[92dvh] glass-panel rounded-none sm:rounded-3xl border-0 sm:border border-glass-border shadow-2xl flex flex-col overflow-hidden my-auto relative"
      >
        {/* Modal Top Header with compact, non-overlapping actions */}
        <div className="p-4 sm:px-6 sm:py-3.5 border-b border-glass-border bg-[#0A1930]/95 shrink-0 flex items-start justify-between gap-3 pt-[max(env(safe-area-inset-top,0px),1rem)]">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="case-modal-applicant-name"
                className="text-base sm:text-xl font-extrabold text-white tracking-tight break-words"
              >
                {caseRecord.applicant_name}
              </h2>
              <div className="flex items-center gap-1.5 flex-wrap">
                <StatusBadge status={caseRecord.status} size="sm" />
                <TierBadge tier={assessment.risk_tier} size="sm" />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-1.5 text-xs text-text-secondary">
              <code className="font-mono text-[#21D4FD] bg-[#06101F] px-1.5 py-0.5 rounded border border-glass-border text-[11px] break-all select-all">
                {caseRecord.case_id}
              </code>
              <span>•</span>
              <div className="flex items-center gap-1 bg-[#06101F] px-2 py-0.5 rounded border border-[#21D4FD]/30 text-emerald-400 font-mono text-[11px] break-all select-all">
                <span className="text-[9px] text-text-secondary uppercase">DT ID:</span>
                <span className="font-bold">{dtId}</span>
              </div>
              <span>•</span>
              <span className="text-slate-300 font-medium">{caseRecord.credential_type}</span>
              <span className="hidden sm:inline">•</span>
              <span className="text-[11px] text-slate-400 hidden sm:inline">{caseRecord.created_at}</span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl glass-card text-text-secondary hover:text-white hover:border-[#21D4FD]/50 transition-all shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-[#21D4FD]"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dedicated Score & Directive Summary Strip */}
        <div className="px-4 py-2.5 sm:px-6 sm:py-3 bg-[#06101F]/90 border-b border-glass-border shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Trust Score & CI */}
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-primary to-[#21D4FD] p-0.5 shadow-md shrink-0">
              <div className="w-full h-full rounded-[10px] bg-[#06101F] flex flex-col items-center justify-center">
                <span className="text-base font-extrabold text-[#21D4FD] leading-none font-mono">
                  {score.toFixed(1)}
                </span>
                <span className="text-[8px] font-bold text-text-secondary uppercase mt-0.5">Trust</span>
              </div>
            </div>

            <div>
              <div className="text-xs text-text-primary font-bold">
                Digital Trust Index: <span className="text-[#21D4FD]">{score.toFixed(1)} / 100</span>
              </div>
              <div className="text-[11px] text-text-secondary font-mono mt-0.5">
                95% CI: <strong className="text-text-primary">[{ci.ci_lower}, {ci.ci_upper}]</strong> (±{ci.margin} pts)
              </div>
            </div>
          </div>

          {/* HITL Recommendation Policy */}
          <div className="sm:border-l border-glass-border sm:pl-4 text-xs max-w-md">
            <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary block">
              Ethical HITL Policy Directive
            </span>
            <p className="text-text-primary font-medium mt-0.5 leading-snug">
              {assessment.recommended_action}
            </p>
          </div>
        </div>

        {/* Dedicated Horizontal Touch-Scrollable Tab Strip */}
        <div className="px-3 sm:px-6 py-2 bg-[#0A1930]/95 border-b border-glass-border shrink-0 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1.5 min-w-max">
            {(
              [
                { id: 'identity', label: 'Identity & Fields' },
                { id: 'forensics', label: 'Forensics' },
                { id: 'xai', label: 'XAI Waterfall' },
                { id: 'review', label: 'Review Station' },
                { id: 'evidence', label: 'Evidence Upload' },
                { id: 'audit', label: 'Audit Hash' }
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-1.5 px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-all focus:outline-none focus:ring-2 focus:ring-[#21D4FD] ${
                  activeTab === tab.id
                    ? 'bg-primary text-white shadow-md ring-1 ring-[#21D4FD]/60'
                    : 'text-text-secondary hover:text-white hover:bg-white/5'
                }`}
                role="tab"
                aria-selected={activeTab === tab.id}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Modal Content */}
        <div className="p-4 md:p-6 overflow-y-auto overscroll-contain flex-1 space-y-5">
          {/* TAB 0: IDENTITY & CROSS-FIELD CONSISTENCY */}
          {activeTab === 'identity' && (
            <div className="space-y-5">
              {identityVer ? (
                <>
                  {/* Five Separated Trust Dimensions */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-[#21D4FD]" />
                        The Five Distinct Verification Dimensions
                      </span>
                      <span className="text-[10px] text-text-secondary">Strict Separation Enforced</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                      {/* 1. Face Similarity */}
                      <div className="p-3.5 rounded-xl bg-[#06101F]/80 border border-glass-border space-y-1.5">
                        <span className="text-[10px] font-bold text-text-secondary uppercase block">1. Face Similarity</span>
                        <div className="flex items-baseline justify-between">
                          <span className="text-lg font-black text-white font-mono">
                            {identityVer.dimensions.face_similarity_score.toFixed(1)}%
                          </span>
                          <ScanFace className="w-4 h-4 text-purple-400" />
                        </div>
                        <span className="text-[11px] font-medium text-purple-300 block leading-tight">
                          {identityVer.dimensions.face_match_verdict}
                        </span>
                        <span className="text-[9px] text-text-secondary block">Cosine vector distance</span>
                      </div>

                      {/* 2. Passive Liveness */}
                      <div className="p-3.5 rounded-xl bg-[#06101F]/80 border border-glass-border space-y-1.5">
                        <span className="text-[10px] font-bold text-text-secondary uppercase block">2. Passive Liveness</span>
                        <div className="flex items-baseline justify-between">
                          <span className="text-lg font-black text-white font-mono">
                            {identityVer.dimensions.liveness_integrity_score.toFixed(1)}%
                          </span>
                          <Camera className="w-4 h-4 text-cyan-400" />
                        </div>
                        <span className="text-[11px] font-medium text-cyan-300 block leading-tight">
                          {identityVer.dimensions.liveness_verdict}
                        </span>
                        <span className="text-[9px] text-text-secondary block">2D FFT spectral decay</span>
                      </div>

                      {/* 3. Document Authenticity */}
                      <div className="p-3.5 rounded-xl bg-[#06101F]/80 border border-glass-border space-y-1.5">
                        <span className="text-[10px] font-bold text-text-secondary uppercase block">3. Doc Authenticity</span>
                        <div className="flex items-baseline justify-between">
                          <span className="text-lg font-black text-white font-mono">
                            {identityVer.dimensions.document_authenticity_score.toFixed(1)}%
                          </span>
                          <FileText className="w-4 h-4 text-emerald-400" />
                        </div>
                        <span className="text-[11px] font-medium text-emerald-300 block leading-tight">
                          {identityVer.dimensions.document_forensic_verdict}
                        </span>
                        <span className="text-[9px] text-text-secondary block">ELA compression forensics</span>
                      </div>

                      {/* 4. Cross-Field Consistency */}
                      <div className="p-3.5 rounded-xl bg-[#06101F]/80 border border-glass-border space-y-1.5">
                        <span className="text-[10px] font-bold text-text-secondary uppercase block">4. Field Consistency</span>
                        <div className="flex items-baseline justify-between">
                          <span className="text-lg font-black text-white font-mono">
                            {identityVer.dimensions.cross_field_consistency_score.toFixed(1)}%
                          </span>
                          <Layers className="w-4 h-4 text-[#21D4FD]" />
                        </div>
                        <span className="text-[11px] font-medium text-[#21D4FD] block leading-tight">
                          {identityVer.dimensions.consistency_verdict}
                        </span>
                        <span className="text-[9px] text-text-secondary block">
                          {identityVer.matched_fields_count}/{identityVer.total_fields_checked} fields verified
                        </span>
                      </div>

                      {/* 5. Authoritative Attestation */}
                      <div className="p-3.5 rounded-xl bg-[#06101F]/80 border border-glass-border space-y-1.5">
                        <span className="text-[10px] font-bold text-text-secondary uppercase block">5. Sovereign Attestation</span>
                        <div className="flex items-baseline justify-between">
                          <span className={`text-xs font-extrabold ${identityVer.dimensions.authoritative_attestation_present ? 'text-emerald-400' : 'text-slate-400'}`}>
                            {identityVer.dimensions.authoritative_attestation_present ? 'VERIFIED' : 'UNLINKED'}
                          </span>
                          <Lock className="w-4 h-4 text-emerald-400" />
                        </div>
                        <span className="text-[11px] font-medium text-text-primary block leading-tight truncate">
                          {identityVer.dimensions.authoritative_attestation_status}
                        </span>
                        <span className="text-[9px] text-text-secondary block">DigiLocker / PKCS#7</span>
                      </div>
                    </div>
                  </div>

                  {/* Field-by-Field Consistency Table */}
                  <div className="p-4 rounded-2xl bg-[#06101F]/80 border border-glass-border space-y-3">
                    <div className="flex items-center justify-between border-b border-glass-border pb-2.5">
                      <span className="text-xs font-bold text-text-primary flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-[#21D4FD]" />
                        Field-by-Field Consistency Cross-Check
                      </span>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-emerald-400 font-semibold">{identityVer.matched_fields_count} Matched</span>
                        <span>•</span>
                        <span className="text-rose-400 font-semibold">{identityVer.mismatched_fields_count} Mismatched</span>
                        {identityVer.inconclusive_fields_count > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-purple-400 font-semibold">{identityVer.inconclusive_fields_count} Inconclusive</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-glass-border/50">
                      <table className="w-full text-left text-xs min-w-[640px]">
                        <thead>
                          <tr className="border-b border-glass-border text-text-secondary font-semibold text-[11px]">
                            <th className="py-2.5 px-3">Field Name</th>
                            <th className="py-2.5 px-3">Declared / Expected</th>
                            <th className="py-2.5 px-3">Extracted (Document OCR)</th>
                            <th className="py-2.5 px-3 text-center">Match Status</th>
                            <th className="py-2.5 px-3">Discrepancy Category</th>
                            <th className="py-2.5 px-3">Evidence Source</th>
                            <th className="py-2.5 px-3">Forensic Explanation</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-glass-border/40">
                          {identityVer.field_results.map((item, idx) => (
                            <tr key={idx} className="hover:bg-white/[0.02] transition-colors">
                              <td className="py-3 px-3 font-semibold text-white whitespace-nowrap">{item.field_name}</td>
                              <td className="py-3 px-3 font-mono text-text-primary">{item.expected_value}</td>
                              <td className="py-3 px-3 font-mono">
                                {item.observed_value ? (
                                  <span className="text-[#21D4FD]">{item.observed_value}</span>
                                ) : (
                                  <span className="text-slate-500 italic">Not extracted</span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-center whitespace-nowrap">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                    item.match_status === 'MATCH'
                                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                      : item.match_status === 'MISMATCH'
                                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                      : item.match_status === 'MISSING'
                                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                      : 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                  }`}
                                >
                                  {item.match_status}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-[11px] text-text-secondary whitespace-nowrap">
                                {item.discrepancy_type.replace(/_/g, ' ')}
                              </td>
                              <td className="py-3 px-3 text-[11px] text-text-secondary whitespace-nowrap font-mono">
                                {item.evidence_source}
                              </td>
                              <td className="py-3 px-3 text-[11px] text-text-secondary max-w-xs leading-snug">
                                {item.explanation}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Cross-Document Contradictions (if any) */}
                  {identityVer.contradictions && identityVer.contradictions.length > 0 && (
                    <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-3">
                      <div className="flex items-center gap-2 text-rose-300 font-bold text-xs uppercase tracking-wide">
                        <AlertTriangle className="w-4 h-4 text-rose-400" />
                        <span>Multi-Source Contradictions Detected ({identityVer.contradictions.length})</span>
                      </div>
                      <div className="space-y-2">
                        {identityVer.contradictions.map((c, i) => (
                          <div key={i} className="p-3 rounded-xl bg-[#06101F]/80 border border-rose-500/20 text-xs space-y-1">
                            <div className="flex items-center justify-between">
                              <strong className="text-white">{c.field_name} Contradiction</strong>
                              <span className="text-[10px] px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                                {c.contradiction_severity}
                              </span>
                            </div>
                            <p className="text-rose-200 text-[11px]">{c.detail}</p>
                            <div className="text-[10px] text-text-secondary flex gap-3 pt-1">
                              <span>Source A: <strong>{c.source_a}</strong> ({c.value_a})</span>
                              <span>•</span>
                              <span>Source B: <strong>{c.source_b}</strong> ({c.value_b})</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Document Visual Quality & Hardware Sensors */}
                  <div className="p-4 rounded-2xl bg-[#06101F]/80 border border-glass-border space-y-3">
                    <div className="flex items-center justify-between border-b border-glass-border pb-2.5">
                      <span className="text-xs font-bold text-text-primary flex items-center gap-1.5">
                        <Camera className="w-4 h-4 text-[#21D4FD]" />
                        Document Image Quality Assessment
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          identityVer.image_quality.quality_verdict === 'EXCELLENT'
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : identityVer.image_quality.quality_verdict === 'ACCEPTABLE'
                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {identityVer.image_quality.quality_verdict}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center text-xs">
                      <div className="p-2.5 rounded-xl bg-[#0A1930]/60 border border-glass-border">
                        <span className="text-[10px] text-text-secondary block">Resolution</span>
                        <strong className="text-white font-mono">{identityVer.image_quality.resolution}</strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#0A1930]/60 border border-glass-border">
                        <span className="text-[10px] text-text-secondary block">Megapixels</span>
                        <strong className="text-white font-mono">{identityVer.image_quality.megapixels} MP</strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#0A1930]/60 border border-glass-border">
                        <span className="text-[10px] text-text-secondary block">Sharpness Variance</span>
                        <strong className="text-[#21D4FD] font-mono">{identityVer.image_quality.sharpness_variance}</strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#0A1930]/60 border border-glass-border">
                        <span className="text-[10px] text-text-secondary block">Mean Luminance</span>
                        <strong className="text-white font-mono">{identityVer.image_quality.mean_luminance}</strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#0A1930]/60 border border-glass-border">
                        <span className="text-[10px] text-text-secondary block">Quality Score</span>
                        <strong className="text-emerald-400 font-mono">{identityVer.image_quality.quality_score}/100</strong>
                      </div>
                    </div>

                    {identityVer.image_quality.quality_findings && identityVer.image_quality.quality_findings.length > 0 && (
                      <div className="text-[11px] text-amber-300 space-y-0.5">
                        {identityVer.image_quality.quality_findings.map((q, i) => (
                          <div key={i}>• {q}</div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Compliance & Regulatory Disclaimer */}
                  <div className="p-3.5 rounded-xl bg-[#06101F]/60 border border-glass-border text-[11px] text-text-secondary">
                    <strong className="text-text-primary block mb-0.5">Institutional AI Governance Notice</strong>
                    {identityVer.limitations_disclaimer}
                  </div>
                </>
              ) : (
                <div className="p-8 text-center text-text-secondary">
                  <Layers className="w-8 h-8 mx-auto text-slate-500 mb-2" />
                  <p className="text-xs">Identity verification cross-check records are being processed or unavailable for this historical case.</p>
                </div>
              )}
            </div>
          )}

          {/* TAB 1: FORENSICS & IMAGES */}
          {activeTab === 'forensics' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Document & ELA Box */}
                <div className="p-4 rounded-2xl bg-[#06101F]/80 border border-glass-border space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-text-primary flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#21D4FD]" />
                      Document Forensic Specimen
                    </span>

                    {assessment.document_forensics.ela_heatmap_base64 && (
                      <button
                        onClick={() => setShowElaHeatmap(!showElaHeatmap)}
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition-all ${
                          showElaHeatmap
                            ? 'bg-primary text-white border-primary'
                            : 'glass-card text-text-secondary hover:text-white'
                        }`}
                      >
                        {showElaHeatmap ? 'ELA Heatmap Active' : 'Show ELA Heatmap'}
                      </button>
                    )}
                  </div>

                  <div className="h-56 bg-[#0A1930] rounded-xl overflow-hidden flex items-center justify-center p-2 border border-glass-border">
                    {showElaHeatmap && assessment.document_forensics.ela_heatmap_base64 ? (
                      <img
                        src={assessment.document_forensics.ela_heatmap_base64}
                        alt="ELA Heatmap"
                        className="w-full h-full object-contain"
                      />
                    ) : caseRecord.document_image_url ? (
                      <img
                        src={caseRecord.document_image_url}
                        alt="Document Credential"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-text-secondary">Image not available</span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2 rounded-xl bg-[#0A1930]/60 border border-glass-border">
                      <div className="text-[10px] text-text-secondary">Tamper Risk</div>
                      <strong className={`text-xs ${assessment.document_forensics.tamper_risk_score > 40 ? 'text-rose-400' : 'text-emerald-400'}`}>
                        {assessment.document_forensics.tamper_risk_score}%
                      </strong>
                    </div>
                    <div className="p-2 rounded-xl bg-[#0A1930]/60 border border-glass-border">
                      <div className="text-[10px] text-text-secondary">ELA Max Div</div>
                      <strong className={`text-xs ${assessment.document_forensics.ela_anomaly_detected ? 'text-rose-400' : 'text-[#21D4FD]'}`}>
                        {assessment.document_forensics.ela_max_divergence}
                      </strong>
                    </div>
                    <div className="p-2 rounded-xl bg-[#0A1930]/60 border border-glass-border">
                      <div className="text-[10px] text-text-secondary">Noise Inconsistency</div>
                      <strong className="text-xs text-emerald-400">
                        {assessment.document_forensics.noise_inconsistency_score}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Biometrics & Selfie Box */}
                <div className="p-4 rounded-2xl bg-[#06101F]/80 border border-glass-border space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-text-primary flex items-center gap-2">
                      <ScanFace className="w-4 h-4 text-purple-400" />
                      Biometric Passive Liveness View
                    </span>

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        assessment.biometric_verification.liveness_risk_score > 40
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      }`}
                    >
                      {assessment.biometric_verification.passive_liveness_verdict}
                    </span>
                  </div>

                  <div className="h-56 bg-[#0A1930] rounded-xl overflow-hidden flex items-center justify-center p-2 border border-glass-border">
                    {caseRecord.selfie_image_url ? (
                      <img
                        src={caseRecord.selfie_image_url}
                        alt="Selfie"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-text-secondary">Portrait not available</span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2 rounded-xl bg-[#0A1930]/60 border border-glass-border">
                      <div className="text-[10px] text-text-secondary">Match Confidence</div>
                      <strong className="text-xs text-emerald-400">
                        {assessment.biometric_verification.biometric_match_confidence}%
                      </strong>
                    </div>
                    <div className="p-2 rounded-xl bg-[#0A1930]/60 border border-glass-border">
                      <div className="text-[10px] text-text-secondary">Liveness Risk</div>
                      <strong className={`text-xs ${assessment.biometric_verification.liveness_risk_score > 40 ? 'text-rose-400' : 'text-emerald-400'}`}>
                        {assessment.biometric_verification.liveness_risk_score}%
                      </strong>
                    </div>
                    <div className="p-2 rounded-xl bg-[#0A1930]/60 border border-glass-border">
                      <div className="text-[10px] text-text-secondary">Cosine Distance</div>
                      <strong className="text-xs text-[#21D4FD]">
                        {assessment.biometric_verification.cosine_similarity.toFixed(3)}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Natural Language Explanation & Findings */}
              <div className="p-4 rounded-2xl bg-[#06101F]/80 border border-glass-border space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#21D4FD]" />
                  Explainable AI (XAI) Synthesis
                </h4>
                <p className="text-xs text-text-primary leading-relaxed bg-[#0A1930] p-3 rounded-xl border border-glass-border/40">
                  {assessment.natural_language_explanation}
                </p>

                <div className="pt-2">
                  <span className="text-[11px] font-bold text-text-secondary block mb-1.5">
                    Engine Inspection Findings:
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                    {assessment.document_forensics.findings.map((f, i) => (
                      <div key={i} className="flex items-start gap-2 p-2 rounded-lg bg-[#0A1930]/60 border border-glass-border/30">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#21D4FD] shrink-0 mt-0.5" />
                        <span className="text-text-secondary text-[11px]">{f}</span>
                      </div>
                    ))}
                    {assessment.biometric_verification.findings.map((f, i) => (
                      <div key={`bio-${i}`} className="flex items-start gap-2 p-2 rounded-lg bg-[#0A1930]/60 border border-glass-border/30">
                        <CheckCircle2 className="w-3.5 h-3.5 text-purple-400 shrink-0 mt-0.5" />
                        <span className="text-text-secondary text-[11px]">{f}</span>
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
                {/* Radar Chart */}
                <div className="p-5 rounded-2xl bg-[#06101F]/80 border border-glass-border flex flex-col items-center">
                  <h4 className="text-xs font-bold text-text-primary uppercase tracking-wider mb-2">
                    Multi-Modal Trust Polygon
                  </h4>
                  <RadarChart scores={assessment.radar_scores} size={300} />
                </div>

                {/* Score Breakdown Summary */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                    Component Performance Matrix
                  </h4>
                  {Object.entries(assessment.radar_scores).map(([k, v]) => (
                    <div key={k} className="p-3 rounded-xl bg-[#06101F]/80 border border-glass-border">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-text-secondary capitalize">{k.replace(/_/g, ' ')}</span>
                        <strong className="text-[#21D4FD] font-mono">{v}%</strong>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-primary to-[#21D4FD]"
                          style={{ width: `${v}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Waterfall Chart */}
              <div className="p-5 rounded-2xl bg-[#06101F]/80 border border-glass-border">
                <h4 className="text-xs font-bold text-text-primary uppercase tracking-wider mb-4">
                  Factor Deduction Waterfall Breakdown (Starting 100 Pts)
                </h4>
                <WaterfallChart items={assessment.waterfall_breakdown} finalScore={score} />
              </div>
            </div>
          )}

          {/* TAB 3: HUMAN-IN-THE-LOOP REVIEW STATION */}
          {activeTab === 'review' && (
            <div className="max-w-2xl mx-auto space-y-5">
              <div className="p-5 rounded-2xl bg-[#06101F]/80 border border-glass-border space-y-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  <h3 className="text-sm font-bold text-text-primary">
                    Officer Review Station & Cryptographic Sign-Off
                  </h3>
                </div>

                {decisionError && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{decisionError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-text-secondary mb-1">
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
                  <label className="block text-xs font-semibold text-text-secondary mb-1">
                    Reviewer Notes & Forensic Rationale (Mandatory)
                  </label>
                  <textarea
                    rows={4}
                    value={reviewerNotes}
                    onChange={(e) => setReviewerNotes(e.target.value)}
                    placeholder="Document evidence findings, secondary authentication notes, or reason for escalation..."
                    className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                  />
                </div>

                {/* Current Decision History */}
                {caseRecord.reviewer_notes && (
                  <div className="p-3 rounded-xl bg-[#0A1930] border border-glass-border text-xs text-text-secondary">
                    <span className="font-bold text-white block">Previous Decision Notes:</span>
                    <p className="mt-1">{caseRecord.reviewer_notes}</p>
                    <div className="text-[10px] text-slate-500 mt-1">
                      By {caseRecord.reviewer_id} at {caseRecord.decision_timestamp}
                    </div>
                  </div>
                )}

                {/* Review Action Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <button
                    onClick={() => handleDecisionSubmit('APPROVED')}
                    disabled={isSubmitting}
                    className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approve & Certify</span>
                  </button>

                  <button
                    onClick={() => handleDecisionSubmit('ESCALATED')}
                    disabled={isSubmitting}
                    className="py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <AlertTriangle className="w-4 h-4" />
                    <span>Escalate Anomaly</span>
                  </button>

                  <button
                    onClick={() => handleDecisionSubmit('REJECTED')}
                    disabled={isSubmitting}
                    className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Reject Credential</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: SUPPLEMENTAL EVIDENCE UPLOAD & SEALING */}
          {activeTab === 'evidence' && (
            <div className="max-w-2xl mx-auto space-y-5">
              <div className="p-5 rounded-2xl bg-[#06101F]/80 border border-glass-border space-y-4">
                <div className="flex items-center gap-2">
                  <FilePlus className="w-5 h-5 text-[#21D4FD]" />
                  <div>
                    <h3 className="text-sm font-bold text-text-primary">
                      Supplemental Evidence & Chain of Custody
                    </h3>
                    <p className="text-[11px] text-text-secondary">
                      Attach secondary documents or notarized affidavits to Case {caseRecord.case_id}.
                      Uploads are stored in the secure evidence vault and sealed with an audit block hash.
                    </p>
                  </div>
                </div>

                {evidenceError && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{evidenceError}</span>
                  </div>
                )}

                {evidenceSuccess && (
                  <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs space-y-1.5">
                    <div className="flex items-center gap-2 font-bold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Evidence Successfully Sealed</span>
                    </div>
                    <div className="font-mono text-[11px] break-all text-slate-300">
                      Audit Block Hash: {evidenceSuccess.audit_block_hash}
                    </div>
                    <div className="text-[10px] text-emerald-400">
                      File Saved: {evidenceSuccess.filename}
                    </div>
                  </div>
                )}

                <form onSubmit={handleUploadEvidence} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-text-secondary mb-1">
                      Evidence Classification
                    </label>
                    <select
                      value={evidenceType}
                      onChange={(e) => setEvidenceType(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl glass-input bg-[#0A1930] text-text-primary border border-glass-border"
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
                    <label className="block text-xs font-semibold text-text-secondary mb-1">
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
                      className="w-full px-3 py-2 text-xs rounded-xl glass-input file:mr-3 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-white hover:file:bg-[#21D4FD] hover:file:text-slate-950 file:transition-all"
                    />
                    {evidenceFile && (
                      <p className="text-[10px] text-[#21D4FD] mt-1">
                        Ready to upload: {evidenceFile.name} ({(evidenceFile.size / 1024).toFixed(1)} KB)
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-text-secondary mb-1">
                      Officer Case Remarks & Provenance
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
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-primary to-[#21D4FD] text-slate-950 font-extrabold text-xs shadow-md hover:brightness-110 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isUploadingEvidence ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Sealing Evidence into Audit Ledger...</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-4 h-4" />
                        <span>Attach & Seal Supplemental Evidence</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 5: AUDIT BLOCK & CRYPTOGRAPHY */}
          {activeTab === 'audit' && (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="p-5 rounded-2xl bg-[#06101F]/80 border border-glass-border space-y-3 font-mono text-xs">
                <div className="flex items-center gap-2 text-text-primary text-sm font-bold font-sans">
                  <Database className="w-4 h-4 text-[#21D4FD]" />
                  <span>Immutable Audit Block Header</span>
                </div>

                <div className="p-3 rounded-xl bg-[#0A1930] border border-glass-border space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-text-secondary block">Case Audit Hash (SHA-256)</span>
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
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-[#21D4FD] transition-colors flex items-center gap-1 text-[10px]"
                      title="Copy SHA-256 Hash"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  </div>
                  <span className="text-emerald-400 break-all text-xs font-mono">{assessment.audit_hash}</span>
                </div>

                <div className="p-3 rounded-xl bg-[#0A1930] border border-glass-border space-y-1">
                  <span className="text-[10px] text-text-secondary block">Compliance Disclaimer</span>
                  <p className="font-sans text-text-secondary text-[11px] leading-relaxed">
                    {assessment.disclaimer}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer with safe area padding */}
        <div className="p-3.5 sm:px-6 sm:py-3 border-t border-glass-border bg-[#0A1930]/95 shrink-0 flex items-center justify-between text-xs text-text-secondary pb-[max(env(safe-area-inset-bottom,0px),0.85rem)]">
          <span className="text-[11px] truncate max-w-[200px] sm:max-w-none">
            TrustX AI Forensic Enclave • Non-Repudiation
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl glass-card text-xs font-bold text-text-primary hover:text-white hover:border-[#21D4FD]/50 transition-all min-h-[38px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-[#21D4FD]"
          >
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
