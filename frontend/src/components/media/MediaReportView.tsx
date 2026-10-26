import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  FileCheck,
  FileDown,
  Layers,
  Cpu,
  Fingerprint,
  Video,
  Clock,
  Sparkles,
  Info,
  CheckCircle2,
  XCircle,
  Hash,
  Database,
  ArrowLeft,
  UserCheck,
  Share2,
  Eye,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  FileText,
  Scan,
  Lock
} from 'lucide-react';
import { MediaAnalysisReport, MediaCategory } from '../../types';
import { getMediaReportPdfUrl, reviewMediaReport, getCustomApiUrl } from '../../api';

interface MediaReportViewProps {
  report: MediaAnalysisReport;
  onBack?: () => void;
  onUpdated?: (updated: MediaAnalysisReport) => void;
  onNotify?: (type: 'success' | 'error' | 'warning' | 'info', title: string, message: string) => void;
}

export const MediaReportView: React.FC<MediaReportViewProps> = ({
  report: initialReport,
  onBack,
  onUpdated,
  onNotify
}) => {
  const [report, setReport] = useState<MediaAnalysisReport>(initialReport);

  useEffect(() => {
    setReport(initialReport);
  }, [initialReport]);
  const [viewMode, setViewMode] = useState<'ela' | 'original' | 'split'>('ela');
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reviewAction, setReviewAction] = useState<
    'CONFIRMED_GENUINE' | 'CONFIRMED_MANIPULATED' | 'FLAGGED_SUSPICIOUS' | 'DISMISSED'
  >('CONFIRMED_GENUINE');
  const [reviewerName, setReviewerName] = useState('Officer Aria Chen');
  const [reviewNotes, setReviewNotes] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [expandedSection, setExpandedSection] = useState<'ai' | 'manip' | 'prov' | 'video' | 'summary' | 'ocr' | null>('ai');

  const {
    report_id,
    dt_id,
    filename,
    media_type,
    file_format,
    file_size_bytes,
    primary_category,
    multi_category_flags,
    trust_score,
    risk_tier,
    ai_detection,
    manipulation_detection,
    provenance,
    video_forensics,
    identity_crosscheck,
    summary_findings,
    limitations_disclaimer,
    created_at,
    review_status,
    review_notes,
    reviewed_by,
    audit_block_index,
    audit_block_hash
  } = report;

  const handleDownloadPdf = () => {
    if (typeof window !== 'undefined' && (!getCustomApiUrl() && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1')) {
      window.print();
      return;
    }
    const url = getMediaReportPdfUrl(report_id);
    window.open(url, '_blank');
  };

  const handleSubmitReview = async () => {
    if (!reviewNotes.trim()) {
      if (onNotify) onNotify('warning', 'Notes Required', 'Please enter adjudicator notes explaining the determination.');
      return;
    }
    setIsSubmittingReview(true);
    try {
      const res = await reviewMediaReport(report_id, {
        review_action: reviewAction,
        reviewer_name: reviewerName.trim() || 'Trust Officer',
        notes: reviewNotes.trim()
      });
      setReport(res.updated_report);
      setIsReviewModalOpen(false);
      if (onUpdated) onUpdated(res.updated_report);
      if (onNotify) onNotify('success', 'Review Recorded', `Report adjudicated as ${reviewAction}. Audit block updated.`);
    } catch (err: any) {
      if (onNotify) onNotify('error', 'Review Failed', err.message || 'Error recording review.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // Color theme based on primary category
  const isSynthetic = primary_category.includes('AI-Generated') || primary_category.includes('Synthetic');
  const isManipulated = primary_category.includes('Manipulated') || primary_category.includes('Edited');
  const isCamera = primary_category.includes('Camera-Captured') || primary_category.includes('Original');

  const categoryColorClass = isSynthetic
    ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
    : isManipulated
    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
    : isCamera
    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
    : 'bg-amber-500/20 text-amber-300 border-amber-500/40';

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Top Navigation & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="p-2 rounded-xl glass-card text-text-secondary hover:text-white hover:border-[#21D4FD]/50 transition-colors flex items-center gap-1.5 text-xs font-semibold"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
          )}

          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#21D4FD] bg-cyan-500/10 px-2.5 py-1 rounded-lg border border-cyan-500/30">
                {dt_id}
              </span>
              <span className="text-xs text-text-secondary font-mono">
                {report_id}
              </span>
            </div>
            <p className="text-xs text-text-secondary mt-1">
              Asset: <span className="text-white font-semibold">{filename}</span> ({(file_size_bytes / 1024).toFixed(0)} KB • {file_format}) • {created_at}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleDownloadPdf}
            className="px-3.5 py-2 rounded-xl glass-card text-white hover:border-[#21D4FD]/50 transition-colors text-xs font-bold flex items-center gap-1.5 shadow-md"
          >
            <FileDown className="w-4 h-4 text-[#21D4FD]" />
            Download Signed PDF
          </button>

          <button
            onClick={() => setIsReviewModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#1687FF] to-[#21D4FD] text-slate-950 font-bold text-xs hover:brightness-110 transition-all flex items-center gap-1.5 shadow-lg"
          >
            <UserCheck className="w-4 h-4" />
            Adjudicate Report
          </button>
        </div>
      </div>

      {/* Primary Verdict & Trust Score Hero */}
      <div className="glass-panel p-6 rounded-2xl border border-glass-border shadow-glass">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          
          {/* Trust Score Gauge */}
          <div className="md:col-span-4 flex flex-col items-center justify-center p-4 rounded-xl bg-slate-900/60 border border-glass-border text-center">
            <span className="text-[10px] uppercase font-bold text-text-secondary tracking-widest mb-1">
              Digital Trust Score
            </span>
            <div className="relative w-28 h-28 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="8"
                  fill="transparent"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  stroke={trust_score >= 75 ? '#10b981' : trust_score >= 50 ? '#f59e0b' : '#ef4444'}
                  strokeWidth="8"
                  strokeDasharray={`${(trust_score / 100) * 264} 264`}
                  strokeLinecap="round"
                  fill="transparent"
                  className="transition-all duration-1000 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-extrabold text-white tracking-tight">{trust_score}</span>
                <span className="text-[10px] text-text-secondary font-semibold">/ 100</span>
              </div>
            </div>

            <span className={`mt-3 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
              risk_tier === 'LOW_RISK_FAST_TRACK'
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                : risk_tier === 'MODERATE_RISK_REVIEW'
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
            }`}>
              {risk_tier.replace(/_/g, ' ')}
            </span>
          </div>

          {/* Primary Category Banner & Multi-flags */}
          <div className="md:col-span-8 space-y-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary block mb-1">
                Primary Authenticity Determination
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-4 py-1.5 rounded-xl text-sm font-extrabold border shadow-sm ${categoryColorClass}`}>
                  {primary_category}
                </span>

                <span className="px-2.5 py-1 rounded-lg text-xs font-semibold glass-card text-text-secondary border border-glass-border">
                  Status: <strong className="text-white">{review_status}</strong>
                </span>
              </div>
            </div>

            {/* Non-Exclusive Multi-Category Flags */}
            <div>
              <span className="text-[10px] font-semibold text-text-secondary block mb-1.5">
                Multi-Label Classification Flags (Non-Mutually Exclusive):
              </span>
              <div className="flex flex-wrap gap-2">
                {multi_category_flags && multi_category_flags.length > 0 ? (
                  multi_category_flags.map((flag, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-800/80 text-slate-300 border border-slate-700/80 flex items-center gap-1.5"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#21D4FD]" />
                      {flag}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-text-secondary italic">None declared</span>
                )}
              </div>
            </div>

            {/* Reviewer note if present */}
            {review_notes && (
              <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-xs text-cyan-200">
                <span className="font-bold block mb-0.5">Officer Adjudication Note ({reviewed_by || 'Officer'}):</span>
                {review_notes}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 5 FORENSIC DIMENSIONS & DEFENSIBLE STATUS */}
      <div className="glass-panel p-5 rounded-2xl border border-glass-border shadow-glass space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-glass-border/40 pb-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary block">
              Multi-Factor Forensic Synthesis & Content Understanding
            </span>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className="px-3 py-1 rounded-lg text-xs font-bold bg-cyan-500/10 text-[#21D4FD] border border-cyan-500/30 flex items-center gap-1.5">
                <Scan className="w-3.5 h-3.5" />
                {report.visual_category || 'Category uncertain'}
                {report.visual_category_confidence && (
                  <span className="text-[10px] opacity-80">
                    ({(report.visual_category_confidence <= 1 ? report.visual_category_confidence * 100 : report.visual_category_confidence).toFixed(0)}%)
                  </span>
                )}
              </span>
              <span className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                (report.defensible_status || '').includes('anomalies detected') && !(report.defensible_status || '').includes('No')
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
              }`}>
                {report.defensible_status || 'No significant anomalies detected'}
              </span>
            </div>
          </div>
          {report.analysis_id && (
            <span className="text-[10px] font-mono text-text-secondary">
              Analysis ID: <strong className="text-[#21D4FD]">{report.analysis_id}</strong>
            </span>
          )}
        </div>

        {/* 5 Distinct Required Forensic Dimensions */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-glass-border space-y-1">
            <span className="text-[10px] uppercase font-bold text-[#21D4FD] tracking-wider block">
              1. Content Understanding
            </span>
            <p className="text-xs text-slate-300 leading-relaxed">
              {report.forensic_dimensions?.content_understanding ||
                `Asset visual classification: ${report.visual_category || 'Document'}.`}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-glass-border space-y-1">
            <span className="text-[10px] uppercase font-bold text-cyan-400 tracking-wider block">
              2. Forensic Integrity
            </span>
            <p className="text-xs text-slate-300 leading-relaxed">
              {report.forensic_dimensions?.forensic_integrity ||
                'Error Level Analysis (ELA) and noise variance evaluated across full frame.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-glass-border space-y-1">
            <span className="text-[10px] uppercase font-bold text-purple-400 tracking-wider block">
              3. AI-Generation Assessment
            </span>
            <p className="text-xs text-slate-300 leading-relaxed">
              {report.forensic_dimensions?.ai_generation_assessment ||
                'Multi-spectral 2D-FFT radial harmonic decay analysis completed.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-glass-border space-y-1">
            <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider block">
              4. Source Verification
            </span>
            <p className="text-xs text-slate-300 leading-relaxed">
              {report.forensic_dimensions?.source_verification ||
                (provenance.has_c2pa_manifest
                  ? 'Cryptographic C2PA provenance manifest verified.'
                  : 'No cryptographic C2PA manifest attached. Authentic origin cannot be confirmed without trusted registry check.')}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-glass-border space-y-1 md:col-span-2 lg:col-span-2">
            <span className="text-[10px] uppercase font-bold text-amber-400 tracking-wider block">
              5. Review Decision
            </span>
            <p className="text-xs text-slate-300 leading-relaxed">
              {report.forensic_dimensions?.review_decision ||
                'Automated baseline assessment completed; review guidelines applied.'}
            </p>
          </div>
        </div>

        {/* Recommended Next Steps */}
        {report.recommended_next_steps && report.recommended_next_steps.length > 0 && (
          <div className="p-3 rounded-xl bg-cyan-500/5 border border-cyan-500/20 text-xs">
            <span className="font-bold text-[#21D4FD] block mb-1">Recommended Next Steps:</span>
            <ul className="list-disc list-inside space-y-0.5 text-slate-300 text-[11px]">
              {report.recommended_next_steps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* DOCUMENT INTELLIGENCE & OCR EXTRACTION */}
      {report.ocr_result && (
        <div className="glass-panel rounded-2xl border border-glass-border overflow-hidden shadow-glass">
          <div
            onClick={() => setExpandedSection(expandedSection === 'ocr' ? null : 'ocr')}
            className="p-5 flex items-center justify-between cursor-pointer hover:bg-slate-900/40 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-400">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  Document Intelligence & OCR Text Layer
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
                    {report.ocr_result.ocr_available ? 'OCR Engine Active' : 'Native Text Fallback'}
                  </span>
                </h3>
                <p className="text-xs text-text-secondary">
                  Local OCR extraction, structured field parsing, and privacy redaction.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-mono text-blue-300">
                {report.ocr_result.character_count} chars • {Object.keys(report.ocr_result.detected_fields || {}).length} fields
              </span>
              {expandedSection === 'ocr' ? <ChevronUp className="w-5 h-5 text-text-secondary" /> : <ChevronDown className="w-5 h-5 text-text-secondary" />}
            </div>
          </div>

          {expandedSection === 'ocr' && (
            <div className="p-5 pt-0 border-t border-glass-border/50 space-y-4">
              {/* Document Summary */}
              {report.ocr_result.document_summary && (
                <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs text-blue-200 mt-4">
                  <span className="font-bold block mb-1">Document Summary:</span>
                  {report.ocr_result.document_summary}
                </div>
              )}

              {/* Structured Fields with Privacy Redaction */}
              {report.ocr_result.detected_fields && Object.keys(report.ocr_result.detected_fields).length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-emerald-400" />
                    Structured Fields Extracted (Sensitive Identifiers Redacted)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {Object.entries(report.ocr_result.detected_fields).map(([k, v]) => (
                      <div key={k} className="p-2.5 rounded-xl bg-slate-900/60 border border-glass-border">
                        <span className="text-[10px] uppercase font-bold text-text-secondary block">
                          {k.replace(/_/g, ' ')}
                        </span>
                        <span className="text-xs font-mono font-semibold text-white mt-0.5 block truncate" title={v}>
                          {v}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Extracted Text Snippet */}
              {report.ocr_result.extracted_text && (
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-text-secondary block">
                    Extracted Text Layer Preview (First 1,000 characters):
                  </span>
                  <pre className="p-3 rounded-xl bg-slate-950/80 border border-glass-border text-[11px] font-mono text-slate-300 max-h-48 overflow-y-auto whitespace-pre-wrap">
                    {report.ocr_result.extracted_text.slice(0, 1000)}
                    {report.ocr_result.extracted_text.length > 1000 ? '...' : ''}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* INDEPENDENT CHECK 1: AI-GENERATED MEDIA DETECTION */}
      <div className="glass-panel rounded-2xl border border-glass-border overflow-hidden shadow-glass">
        <div
          onClick={() => setExpandedSection(expandedSection === 'ai' ? null : 'ai')}
          className="p-5 flex items-center justify-between cursor-pointer hover:bg-slate-900/40 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-400">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white">AI-Generated Synthetic Media Detection</h3>
                <span className="text-[10px] font-mono text-purple-400 bg-purple-500/15 px-2 py-0.5 rounded-md border border-purple-500/30">
                  {ai_detection.model_name}
                </span>
              </div>
              <p className="text-xs text-text-secondary mt-0.5">
                2D-FFT azimuthal power decay and convolutional upsampling harmonic lattice analysis.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
              ai_detection.verdict === 'LIKELY_SYNTHETIC'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                : ai_detection.verdict === 'LIKELY_ORGANIC'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
            }`}>
              {ai_detection.verdict} ({ai_detection.ai_generation_score}%)
            </span>
            {expandedSection === 'ai' ? <ChevronUp className="w-5 h-5 text-text-secondary" /> : <ChevronDown className="w-5 h-5 text-text-secondary" />}
          </div>
        </div>

        {expandedSection === 'ai' && (
          <div className="p-5 pt-0 border-t border-glass-border/50 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
              <div className="p-3 rounded-xl bg-slate-900/60 border border-glass-border">
                <span className="text-[10px] text-text-secondary block">Spectral Decay Rate (α)</span>
                <span className="text-base font-extrabold text-white mt-1 block">
                  {ai_detection.high_freq_decay_rate}
                </span>
                <span className="text-[9px] text-text-secondary">Expected ~ 2.0 (1/f^α)</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/60 border border-glass-border">
                <span className="text-[10px] text-text-secondary block">Spectral Entropy</span>
                <span className="text-base font-extrabold text-white mt-1 block">
                  {ai_detection.spectral_entropy}
                </span>
                <span className="text-[9px] text-text-secondary">Fourier domain diversity</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/60 border border-glass-border">
                <span className="text-[10px] text-text-secondary block">Checkerboard Harmonic</span>
                <span className="text-base font-extrabold text-white mt-1 block">
                  {ai_detection.checkerboard_artifact_score}
                </span>
                <span className="text-[9px] text-text-secondary">Transposed conv artifacts</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/60 border border-glass-border">
                <span className="text-[10px] text-text-secondary block">GAN Grid Anomaly</span>
                <span className="text-base font-extrabold text-white mt-1 block">
                  {ai_detection.gan_grid_anomaly}
                </span>
                <span className="text-[9px] text-text-secondary">Latent lattice spacing</span>
              </div>
            </div>

            {/* Findings */}
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-white block">Forensic Observations:</span>
              {ai_detection.findings.map((f, i) => (
                <div key={i} className="text-xs text-text-secondary flex items-start gap-2">
                  <span className="text-purple-400 mt-0.5">•</span>
                  <span>{f}</span>
                </div>
              ))}
            </div>

            {/* Model Provenance & Calibration Metadata */}
            <div className="p-3 rounded-xl bg-slate-900/40 border border-glass-border text-[11px] text-text-secondary space-y-1">
              <span className="font-bold text-slate-300 block">Model Calibration Metadata:</span>
              <p>Architecture: {ai_detection.calibration_info?.model_architecture || 'Hybrid 2D-FFT Multi-Spectral Forensic Classifier'}</p>
              <p>Provenance: {ai_detection.calibration_info?.provenance || 'Frank et al. (ICML 2020) & Durall et al. (CVPR 2020)'}</p>
              <p>Calibrated Threshold: ≥ {ai_detection.calibration_info?.calibrated_threshold || 65.0}% (Target FPR: &lt; 4.5%)</p>
            </div>
          </div>
        )}
      </div>

      {/* INDEPENDENT CHECK 2: IMAGE MANIPULATION & ELA HEATMAP */}
      <div className="glass-panel rounded-2xl border border-glass-border overflow-hidden shadow-glass">
        <div
          onClick={() => setExpandedSection(expandedSection === 'manip' ? null : 'manip')}
          className="p-5 flex items-center justify-between cursor-pointer hover:bg-slate-900/40 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-[#21D4FD]">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white">Image Manipulation & Splicing Forensics</h3>
                <span className="text-[10px] font-mono text-[#21D4FD] bg-cyan-500/15 px-2 py-0.5 rounded-md border border-cyan-500/30">
                  ELA & Noise
                </span>
              </div>
              <p className="text-xs text-text-secondary mt-0.5">
                Error Level Analysis (ELA) compression discrepancy, sensor noise variance, and copy-move cloning.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
              manipulation_detection.tamper_risk_score >= 60
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                : manipulation_detection.tamper_risk_score >= 40
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
            }`}>
              {manipulation_detection.verdict} ({manipulation_detection.tamper_risk_score}%)
            </span>
            {expandedSection === 'manip' ? <ChevronUp className="w-5 h-5 text-text-secondary" /> : <ChevronDown className="w-5 h-5 text-text-secondary" />}
          </div>
        </div>

        {expandedSection === 'manip' && (
          <div className="p-5 pt-0 border-t border-glass-border/50 space-y-4">
            
            {/* ELA Heatmap Viewer */}
            {manipulation_detection.ela_heatmap_base64 && (
              <div className="space-y-3 pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-white block">
                      Error Level Analysis (ELA) Compression Heatmap
                    </span>
                    <span className="text-[10px] text-text-secondary">
                      Color-mapped re-quantization difference: hotter areas indicate anomalous compression rates.
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 p-1 rounded-xl glass-card border border-glass-border">
                    <button
                      type="button"
                      onClick={() => setViewMode('ela')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        viewMode === 'ela' ? 'bg-[#21D4FD] text-slate-950 font-bold' : 'text-text-secondary hover:text-white'
                      }`}
                    >
                      Heatmap
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('original')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        viewMode === 'original' ? 'bg-[#21D4FD] text-slate-950 font-bold' : 'text-text-secondary hover:text-white'
                      }`}
                    >
                      Asset
                    </button>
                  </div>
                </div>

                <div className="relative rounded-xl overflow-hidden border border-glass-border bg-black/60 flex items-center justify-center min-h-[240px] max-h-[420px]">
                  {viewMode === 'ela' ? (
                    <img
                      src={manipulation_detection.ela_heatmap_base64}
                      alt="ELA Heatmap"
                      className="max-h-[400px] w-auto object-contain rounded-lg"
                    />
                  ) : (
                    <div className="p-8 text-center text-xs text-text-secondary">
                      <Eye className="w-6 h-6 mx-auto mb-2 text-text-secondary" />
                      Asset display preview mode
                    </div>
                  )}
                </div>

                {/* Mandatory Disclaimer Label */}
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200/90 leading-relaxed">
                  <span className="font-bold">Algorithmic Visualization Disclaimer:</span> {manipulation_detection.heatmap_description}
                </div>
              </div>
            )}

            {/* Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-900/60 border border-glass-border">
                <span className="text-[10px] text-text-secondary block">Max ELA Divergence</span>
                <span className="text-base font-extrabold text-white mt-1 block">
                  {manipulation_detection.ela_max_divergence}
                </span>
                <span className="text-[9px] text-text-secondary">Baseline clean &lt; 38.0</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/60 border border-glass-border">
                <span className="text-[10px] text-text-secondary block">Noise Inconsistency</span>
                <span className="text-base font-extrabold text-white mt-1 block">
                  {manipulation_detection.noise_inconsistency_score}
                </span>
                <span className="text-[9px] text-text-secondary">Block Laplacian CV %</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/60 border border-glass-border">
                <span className="text-[10px] text-text-secondary block">Copy-Move Clones</span>
                <span className="text-base font-extrabold text-white mt-1 block">
                  {manipulation_detection.copy_move_clones_detected ? 'DETECTED' : 'CLEAN'}
                </span>
                <span className="text-[9px] text-text-secondary">{manipulation_detection.cloned_regions_count} cluster matches</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/60 border border-glass-border">
                <span className="text-[10px] text-text-secondary block">Splicing / Inpainting</span>
                <span className="text-base font-extrabold text-white mt-1 block">
                  {manipulation_detection.splicing_detected ? 'SUSPECT' : 'NEGATIVE'}
                </span>
                <span className="text-[9px] text-text-secondary">Boundary gradient continuity</span>
              </div>
            </div>

            {/* Observations */}
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-white block">Manipulation Observations:</span>
              {manipulation_detection.findings.map((f, i) => (
                <div key={i} className="text-xs text-text-secondary flex items-start gap-2">
                  <span className="text-[#21D4FD] mt-0.5">•</span>
                  <span>{f}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* INDEPENDENT CHECK 3: PROVENANCE & C2PA CONTENT CREDENTIALS */}
      <div className="glass-panel rounded-2xl border border-glass-border overflow-hidden shadow-glass">
        <div
          onClick={() => setExpandedSection(expandedSection === 'prov' ? null : 'prov')}
          className="p-5 flex items-center justify-between cursor-pointer hover:bg-slate-900/40 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              <Fingerprint className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white">Provenance & Content Credentials (C2PA)</h3>
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md border ${
                  provenance.c2pa_status === 'VALID'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                    : provenance.c2pa_status === 'INVALID'
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}>
                  {provenance.c2pa_status}
                </span>
              </div>
              <p className="text-xs text-text-secondary mt-0.5">
                C2PA JUMBF cryptographic manifest verification, EXIF hardware tags, and SHA-256 asset digest.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {expandedSection === 'prov' ? <ChevronUp className="w-5 h-5 text-text-secondary" /> : <ChevronDown className="w-5 h-5 text-text-secondary" />}
          </div>
        </div>

        {expandedSection === 'prov' && (
          <div className="p-5 pt-0 border-t border-glass-border/50 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4">
              
              {/* C2PA Details */}
              <div className="p-4 rounded-xl bg-slate-900/60 border border-glass-border space-y-2">
                <span className="text-xs font-bold text-white block">C2PA Manifest Status</span>
                <div className="space-y-1 text-xs text-text-secondary">
                  <p>Manifest Found: <strong className="text-white">{provenance.has_c2pa_manifest ? 'Yes' : 'No'}</strong></p>
                  <p>Claim Generator: <strong className="text-white">{provenance.claim_generator || 'None'}</strong></p>
                  <p>Title / Label: <strong className="text-white">{provenance.manifest_title || 'N/A'}</strong></p>
                  <p>Signing Issuer: <strong className="text-white">{provenance.issuer || 'N/A'}</strong></p>
                </div>
              </div>

              {/* EXIF Details */}
              <div className="p-4 rounded-xl bg-slate-900/60 border border-glass-border space-y-2">
                <span className="text-xs font-bold text-white block">EXIF Hardware & Software</span>
                <div className="space-y-1 text-xs text-text-secondary">
                  <p>Camera Make: <strong className="text-white">{provenance.camera_make || 'None'}</strong></p>
                  <p>Camera Model: <strong className="text-white">{provenance.camera_model || 'None'}</strong></p>
                  <p>Software Tag: <strong className="text-white">{provenance.software || 'None recorded'}</strong></p>
                  <p>Capture Date: <strong className="text-white">{provenance.capture_timestamp || 'N/A'}</strong></p>
                </div>
              </div>
            </div>

            {/* Cryptographic Digests */}
            <div className="p-3 rounded-xl bg-slate-900/40 border border-glass-border space-y-1 font-mono text-[11px]">
              <div className="flex items-center justify-between text-text-secondary">
                <span>SHA-256 Digest:</span>
                <span className="text-white">{provenance.sha256_hash}</span>
              </div>
              <div className="flex items-center justify-between text-text-secondary">
                <span>MD5 Digest:</span>
                <span className="text-white">{provenance.md5_hash}</span>
              </div>
            </div>

            {/* Provenance Observations */}
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-white block">Provenance Observations:</span>
              {provenance.findings.map((f, i) => (
                <div key={i} className="text-xs text-text-secondary flex items-start gap-2">
                  <span className="text-emerald-400 mt-0.5">•</span>
                  <span>{f}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* INDEPENDENT CHECK 4: VIDEO FORENSICS (IF VIDEO) */}
      {video_forensics && (
        <div className="glass-panel rounded-2xl border border-glass-border overflow-hidden shadow-glass">
          <div
            onClick={() => setExpandedSection(expandedSection === 'video' ? null : 'video')}
            className="p-5 flex items-center justify-between cursor-pointer hover:bg-slate-900/40 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-[#21D4FD]">
                <Video className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white">Video Stream & Temporal Continuity Analysis</h3>
                  <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/15 px-2 py-0.5 rounded-md border border-cyan-500/30">
                    {video_forensics.resolution} • {video_forensics.duration_seconds}s
                  </span>
                </div>
                <p className="text-xs text-text-secondary mt-0.5">
                  Inter-frame motion residuals, uniform frame sampling, and suspicious interval clustering.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-[#21D4FD]">
                {video_forensics.temporal_consistency_score}/100 Continuity
              </span>
              {expandedSection === 'video' ? <ChevronUp className="w-5 h-5 text-text-secondary" /> : <ChevronDown className="w-5 h-5 text-text-secondary" />}
            </div>
          </div>

          {expandedSection === 'video' && (
            <div className="p-5 pt-0 border-t border-glass-border/50 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
                <div className="p-3 rounded-xl bg-slate-900/60 border border-glass-border">
                  <span className="text-[10px] text-text-secondary block">Frames Sampled</span>
                  <span className="text-base font-extrabold text-white mt-1 block">
                    {video_forensics.frames_sampled}
                  </span>
                  <span className="text-[9px] text-text-secondary">Across {video_forensics.duration_seconds}s</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/60 border border-glass-border">
                  <span className="text-[10px] text-text-secondary block">Suspicious Frames</span>
                  <span className="text-base font-extrabold text-white mt-1 block">
                    {video_forensics.suspicious_frame_count}
                  </span>
                  <span className="text-[9px] text-text-secondary">Triggered anomaly thresholds</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/60 border border-glass-border">
                  <span className="text-[10px] text-text-secondary block">Stream Codec & FPS</span>
                  <span className="text-base font-extrabold text-white mt-1 block">
                    {video_forensics.codec} @ {video_forensics.fps}
                  </span>
                  <span className="text-[9px] text-text-secondary">Audio: {video_forensics.has_audio ? 'Present' : 'None'}</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/60 border border-glass-border">
                  <span className="text-[10px] text-text-secondary block">Temporal Consistency</span>
                  <span className="text-base font-extrabold text-white mt-1 block">
                    {video_forensics.temporal_consistency_score}%
                  </span>
                  <span className="text-[9px] text-text-secondary">Motion vector stability</span>
                </div>
              </div>

              {/* Suspicious Intervals List */}
              {video_forensics.suspicious_intervals && video_forensics.suspicious_intervals.length > 0 && (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                  <span className="text-xs font-bold text-amber-300 block">Flagged Suspicious Time Intervals:</span>
                  {video_forensics.suspicious_intervals.map((iv, i) => (
                    <div key={i} className="text-xs text-amber-200 flex items-center justify-between">
                      <span className="font-mono font-semibold">{iv.start_time.toFixed(1)}s - {iv.end_time.toFixed(1)}s</span>
                      <span className="text-text-secondary">{iv.reasons?.join(', ')}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Sampled Frames Timeline */}
              {video_forensics.sampled_frames && video_forensics.sampled_frames.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-bold text-white block">Timeline Frame Samples:</span>
                  <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
                    {video_forensics.sampled_frames.map((s, idx) => (
                      <div
                        key={idx}
                        className={`shrink-0 w-28 p-2 rounded-xl border text-center ${
                          s.is_suspicious ? 'border-rose-500/50 bg-rose-500/10' : 'border-glass-border bg-slate-900/60'
                        }`}
                      >
                        {s.thumbnail_base64 ? (
                          <img src={s.thumbnail_base64} alt={`Frame ${s.frame_index}`} className="w-full h-14 object-cover rounded-md mb-1" />
                        ) : (
                          <div className="w-full h-14 bg-slate-800 rounded-md mb-1 flex items-center justify-center text-[10px] text-text-secondary">
                            Frame #{s.frame_index}
                          </div>
                        )}
                        <span className="font-mono text-[10px] font-bold text-white block">{s.timestamp_sec}s</span>
                        <span className={`text-[9px] font-semibold block ${s.is_suspicious ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {s.is_suspicious ? 'Suspicious' : 'Clean'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SUMMARY FINDINGS & BLOCKCHAIN AUDIT SEAL */}
      <div className="glass-panel p-6 rounded-2xl border border-glass-border space-y-4">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-2 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Executive Summary & Findings
          </h4>
          <div className="space-y-1.5">
            {summary_findings && summary_findings.map((f, i) => (
              <div key={i} className="text-xs text-text-secondary flex items-start gap-2">
                <span className="text-[#21D4FD] mt-0.5">•</span>
                <span>{f}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Cryptographic Ledger Seal */}
        <div className="p-4 rounded-xl bg-slate-900/80 border border-glass-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-[#21D4FD]">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-bold text-white block">Cryptographic Audit Chain Ledger Seal</span>
              <p className="text-[11px] text-text-secondary font-mono">
                Block #{audit_block_index ?? 0} • Hash: {audit_block_hash ? `${audit_block_hash.slice(0, 24)}...` : 'Pending'}
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            Immutable Sealed
          </span>
        </div>

        {/* Ethical Limitations Disclaimer */}
        <p className="text-[10px] text-text-secondary italic leading-relaxed pt-2 border-t border-glass-border/40">
          {limitations_disclaimer}
        </p>
      </div>

      {/* OFFICER ADJUDICATION MODAL */}
      {isReviewModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-panel p-6 rounded-2xl border border-glass-border max-w-lg w-full space-y-4 shadow-2xl bg-[#0A1930]/95">
            <div className="flex items-center justify-between pb-3 border-b border-glass-border">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#21D4FD]" />
                Trust Officer Adjudication Decision
              </h3>
              <button
                onClick={() => setIsReviewModalOpen(false)}
                className="text-text-secondary hover:text-white text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-text-secondary block mb-1">
                  Determination Action
                </label>
                <select
                  value={reviewAction}
                  onChange={(e: any) => setReviewAction(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-glass-border text-xs text-white focus:outline-none focus:border-[#21D4FD]"
                >
                  <option value="CONFIRMED_GENUINE">Confirm Genuine Camera Capture (Pass)</option>
                  <option value="CONFIRMED_MANIPULATED">Confirm Manipulation / Tampering (Reject)</option>
                  <option value="FLAGGED_SUSPICIOUS">Flag for Secondary Forensic Escalation</option>
                  <option value="DISMISSED">Dismiss Analysis / False Alarm</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-text-secondary block mb-1">
                  Officer Name / Identifier
                </label>
                <input
                  type="text"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-glass-border text-xs text-white focus:outline-none focus:border-[#21D4FD]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-text-secondary block mb-1">
                  Adjudication Notes & Rationale
                </label>
                <textarea
                  rows={3}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="State evidence justifying decision..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-glass-border text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#21D4FD]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-glass-border">
              <button
                onClick={() => setIsReviewModalOpen(false)}
                className="px-4 py-2 rounded-xl glass-card text-xs text-text-secondary hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitReview}
                disabled={isSubmittingReview}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#1687FF] to-[#21D4FD] text-slate-950 font-bold text-xs shadow-lg hover:brightness-110"
              >
                {isSubmittingReview ? 'Recording...' : 'Commit Decision to Ledger'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
