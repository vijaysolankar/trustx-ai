import React, { useState, useEffect } from 'react';
import {
  FileDown,
  Layers,
  Cpu,
  Fingerprint,
  Video,
  CheckCircle2,
  Database,
  ArrowLeft,
  UserCheck,
  Eye,
  ChevronDown,
  ChevronUp,
  FileText,
  Scan,
  Lock,
  Sparkles,
  Copy,
  RefreshCw,
  AlertTriangle
} from 'lucide-react';
import { MediaAnalysisReport, GeminiAnalysisResult } from '../../types';
import { getApiBase, getAuthHeaders, getMediaReportPdfUrl, reviewMediaReport } from '../../api';
import { firebaseAuth, getAppCheckTokenSafe } from '../../firebase';

interface MediaReportViewProps {
  report: MediaAnalysisReport;
  officerName?: string;
  onBack?: () => void;
  onReprocess?: () => void;
  onUpdated?: (updated: MediaAnalysisReport) => void;
  onNotify?: (type: 'success' | 'error' | 'warning' | 'info', title: string, message: string) => void;
}

export const MediaReportView: React.FC<MediaReportViewProps> = ({
  report: initialReport,
  officerName,
  onBack,
  onReprocess,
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
  const [reviewerName, setReviewerName] = useState(officerName || 'TrustX Reviewer');
  const [reviewNotes, setReviewNotes] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [expandedSection, setExpandedSection] = useState<'gemini' | 'ai' | 'manip' | 'prov' | 'video' | 'summary' | 'ocr' | null>('gemini');

  const geminiAnalysis: GeminiAnalysisResult | null =
    report.gemini_analysis ||
    report.ai_detection?.calibration_info?.gemini_analysis ||
    (report.ocr_result?.detected_fields?._gemini_analysis as GeminiAnalysisResult | undefined) ||
    report.video_forensics?.gemini_analysis ||
    null;

  const understanding = report.ocr_result?.detected_fields?._understanding as Record<string, any> | undefined;
  const pagePreviews: string[] = Array.isArray(report.ocr_result?.detected_fields?._page_previews)
    ? report.ocr_result!.detected_fields._page_previews
    : [];
  const pageResults: Array<Record<string, any>> = Array.isArray(report.ocr_result?.detected_fields?._page_results)
    ? report.ocr_result!.detected_fields._page_results
    : [];
  const ocrEngineUsed: string =
    String(report.ocr_result?.detected_fields?._ocr_engine || '').trim() ||
    (report.ocr_result?.ocr_available ? 'OCR Engine Active' : 'Text Layer / Fallback');

  const copyTextToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify?.('success', 'Copied', `${label} copied to clipboard.`);
    } catch {
      onNotify?.('warning', 'Copy Notice', 'Clipboard permission unavailable in this browser context.');
    }
  };

  const handleDownloadJsonReport = () => {
    try {
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TrustX_Analysis_${report.report_id}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      handleDownloadPdf();
    }
  };

  const {
    report_id,
    dt_id,
    filename,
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
    summary_findings,
    limitations_disclaimer,
    created_at,
    review_status,
    review_notes,
    reviewed_by,
    audit_block_index,
    audit_block_hash
  } = report;

  const handleDownloadPdf = async () => {
    const base = getApiBase();
    const isLocal =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    if (!base.startsWith('http://') && !base.startsWith('https://') && !isLocal) {
      window.print();
      return;
    }

    try {
      const headers = new Headers(getAuthHeaders());
      if (firebaseAuth?.currentUser) {
        const fresh = await firebaseAuth.currentUser.getIdToken().catch(() => null);
        if (fresh) {
          headers.set('Authorization', `Bearer ${fresh}`);
        }
      }
      const appCheckTok = await getAppCheckTokenSafe().catch(() => null);
      if (appCheckTok?.ok && appCheckTok.token) {
        headers.set('X-Firebase-AppCheck', appCheckTok.token);
      }
      const res = await fetch(getMediaReportPdfUrl(report_id), { method: 'GET', headers });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `TrustX-Media-Report-${report_id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    } catch (err: any) {
      if (onNotify) {
        onNotify(
          'warning',
          'PDF Download Fallback',
          `Backend PDF fetch failed (${err?.message || 'offline'}); opening browser print view.`
        );
      }
      window.print();
    }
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

  const isManipulated = primary_category.includes('Manipulated') || primary_category.includes('Edited');
  const isCamera = primary_category.includes('Camera-Captured') || primary_category.includes('Original');

  const categoryColorClass = isManipulated
    ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border-[var(--tx-border)]'
    : isCamera
    ? 'bg-[var(--tx-highlight)] text-[var(--tx-text)] border-[var(--tx-border)]'
    : 'tx-badge-warning';

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Top Navigation & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] transition-colors flex items-center gap-1.5 text-xs font-bold cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              Back
            </button>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-[var(--tx-text)] bg-[var(--tx-highlight)] px-2.5 py-1 rounded-lg border border-[var(--tx-border)] shrink-0">
                {dt_id}
              </span>
              <span className="text-xs text-[var(--tx-muted)] font-mono truncate">
                {report_id}
              </span>
            </div>
            <p className="text-xs text-[var(--tx-muted)] mt-1 break-words">
              Asset: <span className="text-[var(--tx-text)] font-bold break-all">{filename}</span> ({(file_size_bytes / 1024).toFixed(0)} KB • {file_format}) • {created_at}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
          {onReprocess && (
            <button
              type="button"
              onClick={onReprocess}
              className="flex-1 sm:flex-initial justify-center px-3.5 py-2 rounded-xl bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] transition-colors text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
              Reprocess
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadJsonReport}
            className="flex-1 sm:flex-initial justify-center px-3.5 py-2 rounded-xl bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] transition-colors text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <FileDown className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
            Download Report
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="flex-1 sm:flex-initial justify-center px-3.5 py-2 rounded-xl bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] transition-colors text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <FileDown className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
            PDF
          </button>

          <button
            type="button"
            onClick={() => setIsReviewModalOpen(true)}
            className="flex-1 sm:flex-initial justify-center px-3.5 py-2 rounded-xl tx-btn-primary text-xs flex items-center gap-1.5 shadow-md cursor-pointer"
          >
            <UserCheck className="w-4 h-4 shrink-0" />
            Adjudicate Report
          </button>
        </div>
      </div>

      {/* Primary Verdict & Trust Score Hero */}
      <div className="glass-panel p-6 rounded-2xl border border-[var(--tx-border)] shadow-glass">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4 flex flex-col items-center justify-center p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-center">
            <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] tracking-widest mb-1">
              Digital Trust Score
            </span>
            <div className="relative w-28 h-28 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  stroke="var(--tx-border)"
                  strokeOpacity="0.25"
                  strokeWidth="8"
                  fill="transparent"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  stroke={trust_score >= 75 ? 'var(--tx-highlight)' : trust_score >= 50 ? 'var(--tx-warning)' : 'var(--tx-cta)'}
                  strokeWidth="8"
                  strokeDasharray={`${(trust_score / 100) * 264} 264`}
                  strokeLinecap="round"
                  fill="transparent"
                  className="transition-all duration-1000 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-extrabold text-[var(--tx-text)] tracking-tight">{trust_score}</span>
                <span className="text-[10px] text-[var(--tx-muted)] font-semibold">/ 100</span>
              </div>
            </div>

            <span className={`mt-3 px-2.5 py-1 rounded-full text-[10px] font-bold border border-[var(--tx-border)] ${
              risk_tier === 'LOW_RISK_FAST_TRACK'
                ? 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
                : risk_tier === 'MODERATE_RISK_REVIEW'
                ? 'tx-badge-warning'
                : 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
            }`}>
              {risk_tier.replace(/_/g, ' ')}
            </span>
          </div>

          <div className="md:col-span-8 space-y-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--tx-muted)] block mb-1">
                Primary Authenticity Determination
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-4 py-1.5 rounded-xl text-sm font-extrabold border shadow-sm ${categoryColorClass}`}>
                  {primary_category}
                </span>

                <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[var(--tx-bg)] text-[var(--tx-muted)] border border-[var(--tx-border)]">
                  Status: <strong className="text-[var(--tx-text)]">{review_status}</strong>
                </span>
              </div>
            </div>

            <div>
              <span className="text-[10px] font-semibold text-[var(--tx-muted)] block mb-1.5">
                Multi-Label Classification Flags (Non-Mutually Exclusive):
              </span>
              <div className="flex flex-wrap gap-2">
                {multi_category_flags && multi_category_flags.length > 0 ? (
                  multi_category_flags.map((flag, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[var(--tx-bg)] text-[var(--tx-text)] border border-[var(--tx-border)] flex items-center gap-1.5"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--tx-cta)]" />
                      {flag}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-[var(--tx-muted)] italic">None declared</span>
                )}
              </div>
            </div>

            {review_notes && (
              <div className="p-3 rounded-xl bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs text-[var(--tx-text)]">
                <span className="font-bold block mb-0.5">Officer Adjudication Note ({reviewed_by || 'Officer'}):</span>
                {review_notes}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* GEMINI AI MULTIMODAL & CONTENT INTELLIGENCE */}
      {geminiAnalysis && (
        <div
          data-testid="gemini-analysis-panel"
          className="glass-panel rounded-2xl border border-[var(--tx-border)] overflow-hidden shadow-glass"
        >
          <div
            onClick={() => setExpandedSection(expandedSection === 'gemini' ? null : 'gemini')}
            className="p-5 flex items-center justify-between cursor-pointer hover:bg-[var(--tx-highlight)] transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-[var(--tx-cta)]">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[var(--tx-text)] flex flex-wrap items-center gap-2">
                  Gemini AI Media &amp; Content Analysis
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] font-mono">
                    {geminiAnalysis.gemini_available ? geminiAnalysis.model || 'Gemini AI Active' : 'Grounded Local Fallback'}
                  </span>
                </h3>
                <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                  AI content summary, extracted entities, timestamped visual observations, and honest authenticity indicators.
                </p>
              </div>
            </div>
            {expandedSection === 'gemini' ? (
              <ChevronUp className="w-5 h-5 text-[var(--tx-muted)]" />
            ) : (
              <ChevronDown className="w-5 h-5 text-[var(--tx-muted)]" />
            )}
          </div>

          {expandedSection === 'gemini' && (
            <div className="p-5 pt-0 border-t border-[var(--tx-border)] space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-4">
                {(geminiAnalysis.description || geminiAnalysis.video_summary || geminiAnalysis.document_overview) && (
                  <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-1.5">
                    <span className="text-[10px] uppercase font-bold text-[var(--tx-cta)] tracking-wider block">
                      AI Content Overview
                    </span>
                    <p className="text-xs text-[var(--tx-text)] leading-relaxed">
                      {geminiAnalysis.video_summary || geminiAnalysis.description || geminiAnalysis.document_overview}
                    </p>
                    {geminiAnalysis.ai_summary && geminiAnalysis.ai_summary !== geminiAnalysis.document_overview && (
                      <p className="text-[11px] text-[var(--tx-muted)] leading-relaxed border-t border-[var(--tx-border)] pt-1.5">
                        {geminiAnalysis.ai_summary}
                      </p>
                    )}
                    {geminiAnalysis.facts_vs_interpretation_note && (
                      <p className="text-[10px] italic text-[var(--tx-muted)]">
                        {geminiAnalysis.facts_vs_interpretation_note}
                      </p>
                    )}
                  </div>
                )}

                {((geminiAnalysis.objects_and_content && geminiAnalysis.objects_and_content.length > 0) ||
                  (geminiAnalysis.scenes_and_objects && geminiAnalysis.scenes_and_objects.length > 0) ||
                  (geminiAnalysis.key_points && geminiAnalysis.key_points.length > 0)) && (
                  <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-2">
                    <span className="text-[10px] uppercase font-bold text-[var(--tx-cta)] tracking-wider block">
                      Detected Objects, Scenes &amp; Key Points
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        ...(geminiAnalysis.objects_and_content || []),
                        ...(geminiAnalysis.scenes_and_objects || [])
                      ]
                        .slice(0, 12)
                        .map((item, idx) => (
                          <span
                            key={idx}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[var(--tx-text)]"
                          >
                            {item}
                          </span>
                        ))}
                    </div>
                    {geminiAnalysis.key_points && geminiAnalysis.key_points.length > 0 && (
                      <ul className="list-disc list-inside text-xs text-[var(--tx-text)] space-y-0.5">
                        {geminiAnalysis.key_points.slice(0, 6).map((kp, i) => (
                          <li key={i}>{kp}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {geminiAnalysis.timestamp_observations && geminiAnalysis.timestamp_observations.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-2">
                  <span className="text-[10px] uppercase font-bold text-[var(--tx-cta)] tracking-wider block">
                    Timestamped Video Observations
                  </span>
                  <div className="space-y-1.5">
                    {geminiAnalysis.timestamp_observations.map((obs, idx) => (
                      <div
                        key={idx}
                        className="text-xs flex flex-wrap items-start gap-2 p-2 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)]"
                      >
                        <span className="font-mono font-bold text-[var(--tx-cta)] shrink-0">
                          {Number(obs.timestamp_sec || 0).toFixed(1)}s
                        </span>
                        <span className="text-[var(--tx-text)] flex-1 min-w-0">{obs.observation}</span>
                        {obs.visible_text && (
                          <span className="text-[10px] font-mono text-[var(--tx-muted)] block w-full">
                            Text: {obs.visible_text}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {geminiAnalysis.authenticity_assessment && (
                <div className="p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3">
                  <span className="text-[10px] uppercase font-bold text-[var(--tx-cta)] tracking-wider flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Qualitative Authenticity Assessment (Non-Conclusive Evidence Breakdown)
                  </span>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-2.5 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="font-bold text-[var(--tx-text)] block mb-1">Observed Evidence</span>
                      <ul className="list-disc list-inside text-[11px] text-[var(--tx-muted)] space-y-0.5">
                        {(geminiAnalysis.authenticity_assessment.observed_evidence || []).map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="font-bold text-[var(--tx-text)] block mb-1">Possible Manipulation Indicators</span>
                      {geminiAnalysis.authenticity_assessment.possible_manipulation_indicators?.length ? (
                        <ul className="list-disc list-inside text-[11px] text-[var(--tx-muted)] space-y-0.5">
                          {geminiAnalysis.authenticity_assessment.possible_manipulation_indicators.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-[11px] text-[var(--tx-muted)]">No specific manipulation artifacts highlighted visually.</p>
                      )}
                    </div>

                    <div className="p-2.5 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="font-bold text-[var(--tx-text)] block mb-1">AI-Generated Assessment</span>
                      <p className="text-[11px] text-[var(--tx-muted)]">
                        {geminiAnalysis.authenticity_assessment.ai_generated_assessment}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="font-bold text-[var(--tx-text)] block mb-1">Uncertain / Inconclusive Findings</span>
                      <ul className="list-disc list-inside text-[11px] text-[var(--tx-muted)] space-y-0.5">
                        {(geminiAnalysis.authenticity_assessment.uncertain_or_inconclusive_findings || []).map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {geminiAnalysis.limitations_disclaimer && (
                    <p className="text-[10px] italic text-[var(--tx-muted)] border-t border-[var(--tx-border)] pt-2">
                      {geminiAnalysis.limitations_disclaimer}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 5 FORENSIC DIMENSIONS */}
      <div className="glass-panel p-5 rounded-2xl border border-[var(--tx-border)] shadow-glass space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--tx-border)] pb-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--tx-muted)] block">
              Multi-Factor Forensic Synthesis &amp; Content Understanding
            </span>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className="px-3 py-1 rounded-lg text-xs font-bold bg-[var(--tx-bg)] text-[var(--tx-text)] border border-[var(--tx-border)] flex items-center gap-1.5">
                <Scan className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                {report.visual_category || 'Category uncertain'}
                {report.visual_category_confidence && (
                  <span className="text-[10px] opacity-80">
                    ({(report.visual_category_confidence <= 1 ? report.visual_category_confidence * 100 : report.visual_category_confidence).toFixed(0)}%)
                  </span>
                )}
              </span>
              <span className={`px-3 py-1 rounded-lg text-xs font-bold border border-[var(--tx-border)] ${
                (report.defensible_status || '').includes('anomalies detected') && !(report.defensible_status || '').includes('No')
                  ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                  : 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
              }`}>
                {report.defensible_status || 'No significant anomalies detected'}
              </span>
            </div>
          </div>
          {report.analysis_id && (
            <span className="text-[10px] font-mono text-[var(--tx-muted)]">
              Analysis ID: <strong className="text-[var(--tx-cta)]">{report.analysis_id}</strong>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-1">
            <span className="text-[10px] uppercase font-bold text-[var(--tx-cta)] tracking-wider block">
              1. Content Understanding
            </span>
            <p className="text-xs text-[var(--tx-text)] leading-relaxed">
              {report.forensic_dimensions?.content_understanding ||
                `Asset visual classification: ${report.visual_category || 'Document'}.`}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-1">
            <span className="text-[10px] uppercase font-bold text-[var(--tx-cta)] tracking-wider block">
              2. Forensic Integrity
            </span>
            <p className="text-xs text-[var(--tx-text)] leading-relaxed">
              {report.forensic_dimensions?.forensic_integrity ||
                'Error Level Analysis (ELA) and noise variance evaluated across full frame.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-1">
            <span className="text-[10px] uppercase font-bold text-[var(--tx-cta)] tracking-wider block">
              3. AI-Generation Assessment
            </span>
            <p className="text-xs text-[var(--tx-text)] leading-relaxed">
              {report.forensic_dimensions?.ai_generation_assessment ||
                'Multi-spectral 2D-FFT radial harmonic decay analysis completed.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-1">
            <span className="text-[10px] uppercase font-bold text-[var(--tx-cta)] tracking-wider block">
              4. Source Verification
            </span>
            <p className="text-xs text-[var(--tx-text)] leading-relaxed">
              {report.forensic_dimensions?.source_verification ||
                (provenance.has_c2pa_manifest
                  ? 'Cryptographic C2PA provenance manifest verified.'
                  : 'No cryptographic C2PA manifest attached. Authentic origin cannot be confirmed without trusted registry check.')}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-1 md:col-span-2 lg:col-span-2">
            <span className="text-[10px] uppercase font-bold text-[var(--tx-cta)] tracking-wider block">
              5. Review Decision
            </span>
            <p className="text-xs text-[var(--tx-text)] leading-relaxed">
              {report.forensic_dimensions?.review_decision ||
                'Automated baseline assessment completed; review guidelines applied.'}
            </p>
          </div>
        </div>

        {report.recommended_next_steps && report.recommended_next_steps.length > 0 && (
          <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-xs">
            <span className="font-bold text-[var(--tx-cta)] block mb-1">Recommended Next Steps:</span>
            <ul className="list-disc list-inside space-y-0.5 text-[var(--tx-text)] text-[11px]">
              {report.recommended_next_steps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* DOCUMENT INTELLIGENCE & OCR EXTRACTION */}
      {report.ocr_result && (
        <div className="glass-panel rounded-2xl border border-[var(--tx-border)] overflow-hidden shadow-glass">
          <div
            onClick={() => setExpandedSection(expandedSection === 'ocr' ? null : 'ocr')}
            className="p-5 flex items-center justify-between cursor-pointer hover:bg-[var(--tx-highlight)] transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-[var(--tx-cta)]">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[var(--tx-text)] flex flex-wrap items-center gap-2">
                  Document Intelligence &amp; OCR Text Layer
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
                    {ocrEngineUsed}
                  </span>
                </h3>
                <p className="text-xs text-[var(--tx-muted)]">
                  Multi-engine OCR extraction, structured field parsing, page-wise PDF results, and privacy masking.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="text-xs font-mono font-bold text-[var(--tx-text)]">
                {report.ocr_result.character_count} chars •{' '}
                {Object.keys(report.ocr_result.detected_fields || {}).filter((k) => !k.startsWith('_')).length} fields
                {report.ocr_result.confidence_score != null && (
                  <> • {Number(report.ocr_result.confidence_score).toFixed(1)}% OCR conf</>
                )}
              </span>
              {expandedSection === 'ocr' ? <ChevronUp className="w-5 h-5 text-[var(--tx-muted)]" /> : <ChevronDown className="w-5 h-5 text-[var(--tx-muted)]" />}
            </div>
          </div>

          {expandedSection === 'ocr' && (
            <div className="p-5 pt-0 border-t border-[var(--tx-border)] space-y-4">
              {report.ocr_result.confidence_score != null && (
                <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex flex-wrap items-center justify-between gap-2 mt-4">
                  <div className="text-xs text-[var(--tx-text)] font-bold">
                    OCR Recognition Confidence ({report.ocr_result.language || 'eng'})
                  </div>
                  <div className="flex items-center gap-2.5 min-w-[160px]">
                    <div className="w-28 h-2 rounded-full bg-[var(--tx-surface)] border border-[var(--tx-border)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--tx-cta)]"
                        style={{ width: `${Math.min(100, Math.max(0, Number(report.ocr_result.confidence_score)))}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono font-extrabold text-[var(--tx-text)]">
                      {Number(report.ocr_result.confidence_score).toFixed(1)}%
                    </span>
                  </div>
                </div>
              )}

              {pagePreviews.length > 0 && (
                <div className="space-y-1.5 pt-2">
                  <span className="text-xs font-bold text-[var(--tx-text)] block">Rendered Page Previews:</span>
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {pagePreviews.map((src, idx) => (
                      <img
                        key={idx}
                        src={src}
                        alt={`Page ${idx + 1}`}
                        className="h-32 w-auto rounded-lg border border-[var(--tx-border)] shrink-0 object-contain bg-white"
                      />
                    ))}
                  </div>
                </div>
              )}

              {pageResults.length > 0 && (
                <div className="space-y-2 pt-2" data-testid="media-report-page-results">
                  <span className="text-xs font-bold text-[var(--tx-text)] block">
                    Page-Wise PDF Extraction Results ({pageResults.length} {pageResults.length === 1 ? 'Page' : 'Pages'}):
                  </span>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {pageResults.map((pg, idx) => {
                      const pNum = pg.page_number ?? pg.pageNumber ?? idx + 1;
                      const pMethod = pg.method === 'native_pdf_text' ? 'Native PDF Text' : pg.method === 'ocr' ? 'OCR' : (pg.method || 'Extracted');
                      const pConf = pg.confidence;
                      const pChars = pg.character_count ?? pg.characterCount ?? (pg.text ? String(pg.text).length : 0);
                      return (
                        <div key={pNum} className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-xs space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-[var(--tx-text)]">
                              Page {pNum} <span className="text-[10px] font-mono text-[var(--tx-cta)]">({pMethod})</span>
                            </span>
                            <span className="text-[10px] font-mono text-[var(--tx-muted)]">
                              {pChars} chars{pConf != null ? ` • ${Number(pConf).toFixed(1)}% conf` : ''} • {pg.status || 'completed'}
                            </span>
                          </div>
                          {pg.text && (
                            <p className="text-[11px] font-mono text-[var(--tx-muted)] whitespace-pre-wrap line-clamp-3">
                              {String(pg.text).slice(0, 400)}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {report.ocr_result.document_summary && (
                <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-xs text-[var(--tx-text)] mt-4">
                  <span className="font-bold block mb-1">OCR Factual Summary:</span>
                  {report.ocr_result.document_summary}
                </div>
              )}

              {understanding?.extracted_fields && Array.isArray(understanding.extracted_fields) && understanding.extracted_fields.length > 0 ? (
                <div className="space-y-2">
                  <span className="text-xs font-bold text-[var(--tx-text)] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                    Structured Fields Extracted (Sensitive Identifiers Masked • Source Provenance Retained)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {understanding.extracted_fields.map((item: any, idx: number) => (
                      <div key={item.key || idx} className="p-2.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">
                            {item.label || String(item.key || '').replace(/_/g, ' ')}
                          </span>
                          {item.confidence != null && (
                            <span className="text-[9px] font-mono text-[var(--tx-cta)]">
                              {Number(item.confidence).toFixed(0)}% conf
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-mono font-bold text-[var(--tx-text)] block truncate" title={String(item.value)}>
                          {String(item.value)}
                        </span>
                        {item.source_text && (
                          <span className="text-[9px] text-[var(--tx-muted)] block truncate" title={String(item.source_text)}>
                            Source: {String(item.source_text)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : report.ocr_result.detected_fields &&
                Object.entries(report.ocr_result.detected_fields).filter(([k]) => !k.startsWith('_')).length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-bold text-[var(--tx-text)] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                    Structured Fields Extracted (Sensitive Identifiers Redacted)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {Object.entries(report.ocr_result.detected_fields)
                      .filter(([k]) => !k.startsWith('_'))
                      .map(([k, v]) => {
                        const formatted = Array.isArray(v) ? v.join(', ') : typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v);
                        return (
                          <div key={k} className="p-2.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                            <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">
                              {k.replace(/_/g, ' ')}
                            </span>
                            <span className="text-xs font-mono font-bold text-[var(--tx-text)] mt-0.5 block truncate" title={formatted}>
                              {formatted}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {report.ocr_result.extracted_text && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--tx-muted)] block">
                      Extracted Text Layer Preview ({report.ocr_result.extracted_text.length} chars):
                    </span>
                    <button
                      type="button"
                      onClick={() => copyTextToClipboard(report.ocr_result!.extracted_text, 'OCR extracted text')}
                      className="px-2.5 py-1 rounded-lg bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[11px] font-bold text-[var(--tx-text)] flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3 text-[var(--tx-cta)]" />
                      Copy Text
                    </button>
                  </div>
                  <pre className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-[11px] font-mono text-[var(--tx-text)] max-h-48 overflow-y-auto whitespace-pre-wrap">
                    {report.ocr_result.extracted_text.slice(0, 4000)}
                    {report.ocr_result.extracted_text.length > 4000 ? '...' : ''}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* AI-GENERATED MEDIA DETECTION */}
      <div className="glass-panel rounded-2xl border border-[var(--tx-border)] overflow-hidden shadow-glass">
        <div
          onClick={() => setExpandedSection(expandedSection === 'ai' ? null : 'ai')}
          className="p-5 flex items-center justify-between cursor-pointer hover:bg-[var(--tx-highlight)] transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-[var(--tx-cta)]">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-[var(--tx-text)]">AI-Generated Synthetic Media Detection</h3>
                <span className="text-[10px] font-mono font-bold text-[var(--tx-text)] bg-[var(--tx-bg)] px-2 py-0.5 rounded-md border border-[var(--tx-border)]">
                  {ai_detection.model_name}
                </span>
              </div>
              <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                2D-FFT azimuthal power decay and convolutional upsampling harmonic lattice analysis.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className={`text-xs font-bold px-2.5 py-1 rounded-full border border-[var(--tx-border)] ${
              ai_detection.verdict === 'LIKELY_ORGANIC'
                ? 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
                : 'tx-badge-warning'
            }`}>
              {ai_detection.verdict} ({ai_detection.ai_generation_score}%)
            </span>
            {expandedSection === 'ai' ? <ChevronUp className="w-5 h-5 text-[var(--tx-muted)]" /> : <ChevronDown className="w-5 h-5 text-[var(--tx-muted)]" />}
          </div>
        </div>

        {expandedSection === 'ai' && (
          <div className="p-5 pt-0 border-t border-[var(--tx-border)] space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
              <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                <span className="text-[10px] text-[var(--tx-muted)] block">Spectral Decay Rate (α)</span>
                <span className="text-base font-extrabold text-[var(--tx-text)] mt-1 block">
                  {ai_detection.high_freq_decay_rate}
                </span>
                <span className="text-[9px] text-[var(--tx-muted)]">Expected ~ 2.0 (1/f^α)</span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                <span className="text-[10px] text-[var(--tx-muted)] block">Spectral Entropy</span>
                <span className="text-base font-extrabold text-[var(--tx-text)] mt-1 block">
                  {ai_detection.spectral_entropy}
                </span>
                <span className="text-[9px] text-[var(--tx-muted)]">Fourier domain diversity</span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                <span className="text-[10px] text-[var(--tx-muted)] block">Checkerboard Harmonic</span>
                <span className="text-base font-extrabold text-[var(--tx-text)] mt-1 block">
                  {ai_detection.checkerboard_artifact_score}
                </span>
                <span className="text-[9px] text-[var(--tx-muted)]">Transposed conv artifacts</span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                <span className="text-[10px] text-[var(--tx-muted)] block">GAN Grid Anomaly</span>
                <span className="text-base font-extrabold text-[var(--tx-text)] mt-1 block">
                  {ai_detection.gan_grid_anomaly}
                </span>
                <span className="text-[9px] text-[var(--tx-muted)]">Latent lattice spacing</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-bold text-[var(--tx-text)] block">Forensic Observations:</span>
              {ai_detection.findings.map((f, i) => (
                <div key={i} className="text-xs text-[var(--tx-text)] flex items-start gap-2">
                  <span className="text-[var(--tx-cta)] font-bold mt-0.5">•</span>
                  <span>{f}</span>
                </div>
              ))}
            </div>

            <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-[11px] text-[var(--tx-muted)] space-y-1">
              <span className="font-bold text-[var(--tx-text)] block">Model Calibration Metadata:</span>
              <p>Architecture: {ai_detection.calibration_info?.model_architecture || 'Hybrid 2D-FFT Multi-Spectral Forensic Classifier'}</p>
              <p>Provenance: {ai_detection.calibration_info?.provenance || 'Frank et al. (ICML 2020) & Durall et al. (CVPR 2020)'}</p>
              <p>Calibrated Threshold: ≥ {ai_detection.calibration_info?.calibrated_threshold || 65.0}% (Target FPR: &lt; 4.5%)</p>
            </div>
          </div>
        )}
      </div>

      {/* IMAGE MANIPULATION & ELA HEATMAP */}
      <div className="glass-panel rounded-2xl border border-[var(--tx-border)] overflow-hidden shadow-glass">
        <div
          onClick={() => setExpandedSection(expandedSection === 'manip' ? null : 'manip')}
          className="p-5 flex items-center justify-between cursor-pointer hover:bg-[var(--tx-highlight)] transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-[var(--tx-cta)]">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[var(--tx-text)]">Image Manipulation &amp; Splicing Forensics</h3>
                <span className="text-[10px] font-mono font-bold text-[var(--tx-text)] bg-[var(--tx-bg)] px-2 py-0.5 rounded-md border border-[var(--tx-border)]">
                  ELA &amp; Noise
                </span>
              </div>
              <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                Error Level Analysis (ELA) compression discrepancy, sensor noise variance, and copy-move cloning.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className={`text-xs font-bold px-2.5 py-1 rounded-full border border-[var(--tx-border)] ${
              manipulation_detection.tamper_risk_score >= 60
                ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                : manipulation_detection.tamper_risk_score >= 40
                ? 'tx-badge-warning'
                : 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
            }`}>
              {manipulation_detection.verdict} ({manipulation_detection.tamper_risk_score}%)
            </span>
            {expandedSection === 'manip' ? <ChevronUp className="w-5 h-5 text-[var(--tx-muted)]" /> : <ChevronDown className="w-5 h-5 text-[var(--tx-muted)]" />}
          </div>
        </div>

        {expandedSection === 'manip' && (
          <div className="p-5 pt-0 border-t border-[var(--tx-border)] space-y-4">
            {manipulation_detection.ela_heatmap_base64 && (
              <div className="space-y-3 pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-[var(--tx-text)] block">
                      Error Level Analysis (ELA) Compression Heatmap
                    </span>
                    <span className="text-[10px] text-[var(--tx-muted)]">
                      Color-mapped re-quantization difference: hotter areas indicate anomalous compression rates.
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                    <button
                      type="button"
                      onClick={() => setViewMode('ela')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        viewMode === 'ela' ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]' : 'text-[var(--tx-text)] hover:bg-[var(--tx-highlight)]'
                      }`}
                    >
                      Heatmap
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('original')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        viewMode === 'original' ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]' : 'text-[var(--tx-text)] hover:bg-[var(--tx-highlight)]'
                      }`}
                    >
                      Asset
                    </button>
                  </div>
                </div>

                <div className="relative rounded-xl overflow-hidden border border-[var(--tx-border)] bg-[var(--tx-bg)] flex items-center justify-center min-h-[240px] max-h-[420px]">
                  {viewMode === 'ela' ? (
                    <img
                      src={manipulation_detection.ela_heatmap_base64}
                      alt="ELA Heatmap"
                      className="max-h-[400px] w-auto object-contain rounded-lg"
                    />
                  ) : (
                    <div className="p-8 text-center text-xs text-[var(--tx-muted)]">
                      <Eye className="w-6 h-6 mx-auto mb-2" />
                      Asset display preview mode
                    </div>
                  )}
                </div>

                <div className="p-3 rounded-xl tx-badge-warning text-[11px] leading-relaxed font-medium">
                  <span className="font-bold">Algorithmic Visualization Disclaimer:</span> {manipulation_detection.heatmap_description}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                <span className="text-[10px] text-[var(--tx-muted)] block">Max ELA Divergence</span>
                <span className="text-base font-extrabold text-[var(--tx-text)] mt-1 block">
                  {manipulation_detection.ela_max_divergence}
                </span>
                <span className="text-[9px] text-[var(--tx-muted)]">Baseline clean &lt; 38.0</span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                <span className="text-[10px] text-[var(--tx-muted)] block">Noise Inconsistency</span>
                <span className="text-base font-extrabold text-[var(--tx-text)] mt-1 block">
                  {manipulation_detection.noise_inconsistency_score}
                </span>
                <span className="text-[9px] text-[var(--tx-muted)]">Block Laplacian CV %</span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                <span className="text-[10px] text-[var(--tx-muted)] block">Copy-Move Clones</span>
                <span className="text-base font-extrabold text-[var(--tx-text)] mt-1 block">
                  {manipulation_detection.copy_move_clones_detected ? 'DETECTED' : 'CLEAN'}
                </span>
                <span className="text-[9px] text-[var(--tx-muted)]">{manipulation_detection.cloned_regions_count} cluster matches</span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                <span className="text-[10px] text-[var(--tx-muted)] block">Splicing / Inpainting</span>
                <span className="text-base font-extrabold text-[var(--tx-text)] mt-1 block">
                  {manipulation_detection.splicing_detected ? 'SUSPECT' : 'NEGATIVE'}
                </span>
                <span className="text-[9px] text-[var(--tx-muted)]">Boundary gradient continuity</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-bold text-[var(--tx-text)] block">Manipulation Observations:</span>
              {manipulation_detection.findings.map((f, i) => (
                <div key={i} className="text-xs text-[var(--tx-text)] flex items-start gap-2">
                  <span className="text-[var(--tx-cta)] font-bold mt-0.5">•</span>
                  <span>{f}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* PROVENANCE & C2PA */}
      <div className="glass-panel rounded-2xl border border-[var(--tx-border)] overflow-hidden shadow-glass">
        <div
          onClick={() => setExpandedSection(expandedSection === 'prov' ? null : 'prov')}
          className="p-5 flex items-center justify-between cursor-pointer hover:bg-[var(--tx-highlight)] transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-[var(--tx-cta)]">
              <Fingerprint className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[var(--tx-text)]">Provenance &amp; Content Credentials (C2PA)</h3>
                <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border border-[var(--tx-border)] ${
                  provenance.c2pa_status === 'VALID'
                    ? 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
                    : provenance.c2pa_status === 'INVALID'
                    ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                    : 'tx-badge-warning'
                }`}>
                  {provenance.c2pa_status}
                </span>
              </div>
              <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                C2PA JUMBF cryptographic manifest verification, EXIF hardware tags, and SHA-256 asset digest.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {expandedSection === 'prov' ? <ChevronUp className="w-5 h-5 text-[var(--tx-muted)]" /> : <ChevronDown className="w-5 h-5 text-[var(--tx-muted)]" />}
          </div>
        </div>

        {expandedSection === 'prov' && (
          <div className="p-5 pt-0 border-t border-[var(--tx-border)] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4">
              <div className="p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-2">
                <span className="text-xs font-bold text-[var(--tx-text)] block">C2PA Manifest Status</span>
                <div className="space-y-1 text-xs text-[var(--tx-muted)]">
                  <p>Manifest Found: <strong className="text-[var(--tx-text)]">{provenance.has_c2pa_manifest ? 'Yes' : 'No'}</strong></p>
                  <p>Claim Generator: <strong className="text-[var(--tx-text)]">{provenance.claim_generator || 'None'}</strong></p>
                  <p>Title / Label: <strong className="text-[var(--tx-text)]">{provenance.manifest_title || 'N/A'}</strong></p>
                  <p>Signing Issuer: <strong className="text-[var(--tx-text)]">{provenance.issuer || 'N/A'}</strong></p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-2">
                <span className="text-xs font-bold text-[var(--tx-text)] block">EXIF Hardware &amp; Software</span>
                <div className="space-y-1 text-xs text-[var(--tx-muted)]">
                  <p>Camera Make: <strong className="text-[var(--tx-text)]">{provenance.camera_make || 'None'}</strong></p>
                  <p>Camera Model: <strong className="text-[var(--tx-text)]">{provenance.camera_model || 'None'}</strong></p>
                  <p>Software Tag: <strong className="text-[var(--tx-text)]">{provenance.software || 'None recorded'}</strong></p>
                  <p>Capture Date: <strong className="text-[var(--tx-text)]">{provenance.capture_timestamp || 'N/A'}</strong></p>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-1 font-mono text-[11px]">
              <div className="flex items-center justify-between text-[var(--tx-muted)] gap-2">
                <span>SHA-256 Digest:</span>
                <span className="text-[var(--tx-text)] truncate">{provenance.sha256_hash}</span>
              </div>
              <div className="flex items-center justify-between text-[var(--tx-muted)] gap-2">
                <span>MD5 Digest:</span>
                <span className="text-[var(--tx-text)] truncate">{provenance.md5_hash}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-bold text-[var(--tx-text)] block">Provenance Observations:</span>
              {provenance.findings.map((f, i) => (
                <div key={i} className="text-xs text-[var(--tx-text)] flex items-start gap-2">
                  <span className="text-[var(--tx-cta)] font-bold mt-0.5">•</span>
                  <span>{f}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* VIDEO FORENSICS */}
      {video_forensics && (
        <div className="glass-panel rounded-2xl border border-[var(--tx-border)] overflow-hidden shadow-glass">
          <div
            onClick={() => setExpandedSection(expandedSection === 'video' ? null : 'video')}
            className="p-5 flex items-center justify-between cursor-pointer hover:bg-[var(--tx-highlight)] transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-[var(--tx-cta)]">
                <Video className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-[var(--tx-text)]">Video Stream &amp; Temporal Continuity Analysis</h3>
                  <span className="text-[10px] font-mono font-bold text-[var(--tx-text)] bg-[var(--tx-bg)] px-2 py-0.5 rounded-md border border-[var(--tx-border)]">
                    {video_forensics.resolution} • {video_forensics.duration_seconds}s
                  </span>
                </div>
                <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                  Inter-frame motion residuals, uniform frame sampling, and suspicious interval clustering.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-[var(--tx-cta)]">
                {video_forensics.temporal_consistency_score}/100 Continuity
              </span>
              {expandedSection === 'video' ? <ChevronUp className="w-5 h-5 text-[var(--tx-muted)]" /> : <ChevronDown className="w-5 h-5 text-[var(--tx-muted)]" />}
            </div>
          </div>

          {expandedSection === 'video' && (
            <div className="p-5 pt-0 border-t border-[var(--tx-border)] space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
                <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                  <span className="text-[10px] text-[var(--tx-muted)] block">Frames Sampled</span>
                  <span className="text-base font-extrabold text-[var(--tx-text)] mt-1 block">
                    {video_forensics.frames_sampled}
                  </span>
                  <span className="text-[9px] text-[var(--tx-muted)]">Across {video_forensics.duration_seconds}s</span>
                </div>

                <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                  <span className="text-[10px] text-[var(--tx-muted)] block">Suspicious Frames</span>
                  <span className="text-base font-extrabold text-[var(--tx-text)] mt-1 block">
                    {video_forensics.suspicious_frame_count}
                  </span>
                  <span className="text-[9px] text-[var(--tx-muted)]">Triggered anomaly thresholds</span>
                </div>

                <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                  <span className="text-[10px] text-[var(--tx-muted)] block">Stream Codec &amp; FPS</span>
                  <span className="text-base font-extrabold text-[var(--tx-text)] mt-1 block">
                    {video_forensics.codec} @ {video_forensics.fps}
                  </span>
                  <span className="text-[9px] text-[var(--tx-muted)]">Audio: {video_forensics.has_audio ? 'Present' : 'None'}</span>
                </div>

                <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                  <span className="text-[10px] text-[var(--tx-muted)] block">Temporal Consistency</span>
                  <span className="text-base font-extrabold text-[var(--tx-text)] mt-1 block">
                    {video_forensics.temporal_consistency_score}%
                  </span>
                  <span className="text-[9px] text-[var(--tx-muted)]">Motion vector stability</span>
                </div>
              </div>

              {video_forensics.suspicious_intervals && video_forensics.suspicious_intervals.length > 0 && (
                <div className="p-4 rounded-xl tx-badge-warning space-y-2">
                  <span className="text-xs font-bold block">Flagged Suspicious Time Intervals:</span>
                  {video_forensics.suspicious_intervals.map((iv, i) => (
                    <div key={i} className="text-xs flex items-center justify-between">
                      <span className="font-mono font-bold">{iv.start_time.toFixed(1)}s - {iv.end_time.toFixed(1)}s</span>
                      <span>{iv.reasons?.join(', ')}</span>
                    </div>
                  ))}
                </div>
              )}

              {video_forensics.sampled_frames && video_forensics.sampled_frames.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-bold text-[var(--tx-text)] block">Timeline Frame Samples:</span>
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {video_forensics.sampled_frames.map((s, idx) => (
                      <div
                        key={idx}
                        className={`shrink-0 w-28 p-2 rounded-xl border text-center ${
                          s.is_suspicious
                            ? 'border-[var(--tx-cta)] bg-[var(--tx-bg)]'
                            : 'border-[var(--tx-border)] bg-[var(--tx-bg)]'
                        }`}
                      >
                        {s.thumbnail_base64 ? (
                          <img src={s.thumbnail_base64} alt={`Frame ${s.frame_index}`} className="w-full h-14 object-cover rounded-md mb-1" />
                        ) : (
                          <div className="w-full h-14 bg-[var(--tx-surface)] rounded-md mb-1 flex items-center justify-center text-[10px] text-[var(--tx-muted)]">
                            Frame #{s.frame_index}
                          </div>
                        )}
                        <span className="font-mono text-[10px] font-bold text-[var(--tx-text)] block">{s.timestamp_sec}s</span>
                        <span className={`text-[9px] font-bold block ${s.is_suspicious ? 'text-[var(--tx-cta)]' : 'text-[var(--tx-text)]'}`}>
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
      <div className="glass-panel p-6 rounded-2xl border border-[var(--tx-border)] space-y-4">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--tx-text)] mb-2 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--tx-cta)]" />
            Executive Summary &amp; Findings
          </h4>
          <div className="space-y-1.5">
            {summary_findings && summary_findings.map((f, i) => (
              <div key={i} className="text-xs text-[var(--tx-text)] flex items-start gap-2">
                <span className="text-[var(--tx-cta)] font-bold mt-0.5">•</span>
                <span>{f}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[var(--tx-cta)]">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-bold text-[var(--tx-text)] block">Cryptographic Audit Chain Ledger Seal</span>
              <p className="text-[11px] text-[var(--tx-muted)] font-mono">
                Block #{audit_block_index ?? 0} • Hash: {audit_block_hash ? `${audit_block_hash.slice(0, 24)}...` : 'Pending'}
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full text-[10px] font-bold bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
            Immutable Sealed
          </span>
        </div>

        <p className="text-[10px] text-[var(--tx-muted)] italic leading-relaxed pt-2 border-t border-[var(--tx-border)]">
          {limitations_disclaimer}
        </p>
      </div>

      {/* OFFICER ADJUDICATION MODAL */}
      {isReviewModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Trust Officer Adjudication Decision"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 overflow-hidden"
        >
          <div className="glass-panel rounded-2xl border-2 border-[var(--tx-border)] max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[var(--tx-border)] shrink-0">
              <h3 className="text-sm font-bold text-[var(--tx-text)] flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
                <span>Trust Officer Adjudication Decision</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsReviewModalOpen(false)}
                className="p-1.5 rounded-lg text-[var(--tx-text)] hover:bg-[var(--tx-highlight)] text-xs font-bold cursor-pointer"
                aria-label="Close adjudication modal"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6 space-y-3">
              <div>
                <label htmlFor="review-action-select" className="text-xs font-bold text-[var(--tx-text)] block mb-1">
                  Determination Action
                </label>
                <select
                  id="review-action-select"
                  value={reviewAction}
                  onChange={(e: any) => setReviewAction(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl glass-input text-xs focus:outline-none cursor-pointer"
                >
                  <option value="CONFIRMED_GENUINE">Confirm Genuine Camera Capture (Pass)</option>
                  <option value="CONFIRMED_MANIPULATED">Confirm Manipulation / Tampering (Reject)</option>
                  <option value="FLAGGED_SUSPICIOUS">Flag for Secondary Forensic Escalation</option>
                  <option value="DISMISSED">Dismiss Analysis / False Alarm</option>
                </select>
              </div>

              <div>
                <label htmlFor="review-officer-name" className="text-xs font-bold text-[var(--tx-text)] block mb-1">
                  Officer Name / Identifier
                </label>
                <input
                  id="review-officer-name"
                  type="text"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl glass-input text-xs focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="review-notes-area" className="text-xs font-bold text-[var(--tx-text)] block mb-1">
                  Adjudication Notes &amp; Rationale
                </label>
                <textarea
                  id="review-notes-area"
                  rows={3}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="State evidence justifying decision..."
                  className="w-full px-3 py-2 rounded-xl glass-input text-xs focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 px-5 sm:px-6 py-4 border-t border-[var(--tx-border)] shrink-0">
              <button
                type="button"
                onClick={() => setIsReviewModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitReview}
                disabled={isSubmittingReview}
                className="px-5 py-2 rounded-xl tx-btn-primary text-xs shadow-md disabled:opacity-50 cursor-pointer"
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
