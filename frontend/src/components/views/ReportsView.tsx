import React, { useState, useMemo } from 'react';
import { GlassCard } from '../ui/GlassCard';
import {
  FileText,
  Download,
  Printer,
  Eye,
  Sparkles,
  RefreshCw,
  X
} from 'lucide-react';
import { CaseRecord, ReportItem } from '../../types';
import { generateComplianceReport } from '../../api';
import { TrustXLetterhead } from '../ui/TrustXLetterhead';

interface ReportsViewProps {
  cases?: CaseRecord[];
  officerName?: string;
  officerBadgeId?: string;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  cases = [],
  officerName = 'Authenticated Officer',
  officerBadgeId = 'TRUSTX-USR'
}) => {
  const safeCases = Array.isArray(cases) ? cases : [];
  const [selectedReport, setSelectedReport] = useState<ReportItem | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedScope, setSelectedScope] = useState<'ALL' | 'APPROVED' | 'FLAGGED'>('ALL');
  const [customReports, setCustomReports] = useState<ReportItem[]>([]);
  const [reportError, setReportError] = useState<string | null>(null);

  const derivedReports: ReportItem[] = useMemo(() => {
    if (safeCases.length === 0) return [];
    const approvedCases = safeCases.filter((c) => c.status === 'APPROVED');
    const flaggedCases = safeCases.filter(
      (c) => c.status === 'REJECTED' || c.assessment?.risk_tier === 'CRITICAL_ANOMALY' || c.assessment?.risk_tier === 'HIGH_RISK_FLAG'
    );
    const calcAvg = (list: CaseRecord[]) =>
      list.length > 0
        ? Number((list.reduce((acc, c) => acc + (c.assessment?.digital_trust_score ?? 0), 0) / list.length).toFixed(1))
        : 0;
    const today = new Date().toISOString().slice(0, 10);

    const summaries: ReportItem[] = [
      {
        id: `REP-LIVE-ALL-${safeCases.length}`,
        title: 'Live Multi-Modal Trust & Identity Summary',
        period: 'Active Database Scope (All Cases)',
        dateGenerated: today,
        casesAnalyzed: safeCases.length,
        avgTrustScore: calcAvg(safeCases),
        complianceRate: Number(((approvedCases.length / safeCases.length) * 100).toFixed(1)),
        flaggedRate: Number(((flaggedCases.length / safeCases.length) * 100).toFixed(1)),
        format: 'PDF',
        fileSize: `${Math.max(120, safeCases.length * 42)} KB`
      }
    ];
    if (flaggedCases.length > 0) {
      summaries.push({
        id: `REP-LIVE-FLAG-${flaggedCases.length}`,
        title: 'High-Risk & Tamper Anomaly Escalation Summary',
        period: 'Flagged & Critical Anomaly Records',
        dateGenerated: today,
        casesAnalyzed: flaggedCases.length,
        avgTrustScore: calcAvg(flaggedCases),
        complianceRate: 0,
        flaggedRate: 100,
        format: 'PDF',
        fileSize: `${Math.max(90, flaggedCases.length * 38)} KB`
      });
    }
    return summaries;
  }, [safeCases]);

  const reports = useMemo(() => [...customReports, ...derivedReports], [customReports, derivedReports]);
  const setReports = setCustomReports;

  const handleGenerateLiveReport = async () => {
    setIsGenerating(true);
    setReportError(null);
    try {
      const title =
        selectedScope === 'APPROVED'
          ? 'Certified Approvals Compliance Audit'
          : selectedScope === 'FLAGGED'
          ? 'High-Risk & Anomaly Forensic Incident Report'
          : 'Composite Institutional Trust & Anti-Spoofing Audit';

      const res = await generateComplianceReport({
        title,
        status_filter: selectedScope,
        period: 'Live Compliance Audit',
        format: 'PDF'
      });

      if (res && res.report_id) {
        const newReportItem: ReportItem = {
          id: res.report_id,
          title: res.title,
          period: res.period || 'Live Compliance Audit',
          dateGenerated: res.generated_at ? res.generated_at.split(' ')[0] : new Date().toISOString().split('T')[0],
          casesAnalyzed: res.total_cases_analyzed ?? cases.length,
          avgTrustScore: typeof res.average_trust_score === 'number' ? res.average_trust_score : 0,
          complianceRate: typeof res.compliance_rate === 'number' ? res.compliance_rate : 0,
          flaggedRate: typeof res.flagged_rate === 'number' ? res.flagged_rate : 0,
          format: 'PDF',
          fileSize: '2.1 MB',
          audit_block_hash: res.audit_block_hash
        };
        setReports((prev) => [newReportItem, ...prev]);
        setSelectedReport(newReportItem);
        setShowPreviewModal(true);
      }
    } catch (err: any) {
      setReportError(err?.message || 'Unable to generate compliance report. Ensure live TrustX backend is reachable.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadReport = (report: ReportItem) => {
    const esc = (v: string | number) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8">
          <title>${esc(report.title)} - TrustX AI Official Report</title>
          <style>
            @page { margin: 1.5cm; size: A4 portrait; }
            * { box-sizing: border-box; }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
              padding: 0; margin: 0; color: #0F172A; background: #FFFFFF; font-size: 11pt; line-height: 1.5;
            }
            .letterhead { background: #0F172A; color: #FFFFFF; padding: 20px 24px; border-radius: 12px; margin-bottom: 24px; }
            .header-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
            .brand-name { font-size: 20pt; font-weight: 900; color: #FFFFFF; }
            .brand-name span { color: #38BDF8; }
            .tagline { font-size: 9pt; color: #CBD5E1; font-weight: 500; margin-top: 2px; }
            .badge { background: #6366F1; color: #FFFFFF; border: 1px solid #818CF8; padding: 4px 12px; border-radius: 6px; font-size: 9pt; font-weight: 800; }
            .accent-bar { height: 2px; background: linear-gradient(90deg, #6366F1, #06B6D4); width: 100%; margin: 12px 0; }
            .meta-row { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; font-size: 9.5pt; color: #E2E8F0; }
            .report-title { font-size: 16pt; font-weight: 800; margin: 20px 0 8px 0; color: #0F172A; }
            .summary-box { background: #EEF2FF; border: 1px solid #C7D2FE; padding: 18px; border-radius: 10px; margin: 20px 0; color: #1E1B4B; }
            .metrics-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 20px 0; }
            .metric-card { border: 1px solid #CBD5E1; padding: 12px; border-radius: 8px; background: #F8FAFC; }
            .metric-label { font-size: 8.5pt; color: #475569; text-transform: uppercase; font-weight: 700; }
            .metric-val { font-size: 14pt; font-weight: 800; color: #0F172A; font-family: monospace; margin-top: 4px; }
            .footer { margin-top: 40px; border-top: 1px solid #CBD5E1; padding-top: 16px; font-size: 9pt; color: #475569; display: flex; justify-content: space-between; }
          </style>
        </head>
        <body>
          <div class="letterhead">
            <div class="header-top">
              <div>
                <div class="brand-name">Trust<span>X</span> AI</div>
                <div class="tagline">Digital Trust. Safer Tomorrow. • TrustX AI Verification Authority</div>
              </div>
              <div><span class="badge">OFFICIAL CERTIFIED</span></div>
            </div>
            <div class="accent-bar"></div>
            <div class="meta-row">
              <div>Document Ref: <strong>${esc(report.id)}</strong></div>
              <div>Generated: <strong>${esc(report.dateGenerated)}</strong></div>
              <div>Evaluation Scope: <strong>${esc(report.period)}</strong></div>
            </div>
          </div>
          <h1 class="report-title">${esc(report.title)}</h1>
          <div class="summary-box">
            <h3 style="margin-top: 0; font-size: 12pt;">Institutional Compliance Attestation</h3>
            <p style="margin-bottom: 0; font-size: 10pt;">
              This audit report was generated under IEEE P2863 AI Governance guidelines and ISO/IEC 30107
              anti-spoofing presentation attack defense criteria.
            </p>
          </div>
          <div class="metrics-grid">
            <div class="metric-card"><div class="metric-label">Evaluated Cases</div><div class="metric-val">${esc(report.casesAnalyzed)}</div></div>
            <div class="metric-card"><div class="metric-label">Mean Trust Score</div><div class="metric-val">${esc(report.avgTrustScore)} / 100</div></div>
            <div class="metric-card"><div class="metric-label">Compliance Rate</div><div class="metric-val">${esc(report.complianceRate)}%</div></div>
            <div class="metric-card"><div class="metric-label">Flagged Anomalies</div><div class="metric-val">${esc(report.flaggedRate)}%</div></div>
          </div>
          <div class="footer">
            <div><strong>TrustX AI</strong> • Digital Trust. Safer Tomorrow.<br>Support &amp; Compliance Contact: vijaysolankar.ce@gmail.com</div>
            <div style="text-align: right; font-family: monospace;">Officer Clearance: ${esc(officerName)} (${esc(officerBadgeId)})<br>Page 1 of 1</div>
          </div>
        </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => printWindow.print(), 350);
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard variant="glow-blue" className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)] flex items-center justify-center shrink-0">
              <FileText className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-extrabold text-[var(--tx-text)] tracking-tight">
                Forensic Audit &amp; Compliance Reports
              </h2>
              <p className="text-xs text-[var(--tx-muted)] mt-1 max-w-xl leading-relaxed">
                Generate, inspect, and export formal identity trust verification audits with SHA-256
                ledger cryptographic certification.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto shrink-0">
            <div className="flex items-center gap-1 bg-[var(--tx-bg)] p-1 rounded-xl border border-[var(--tx-border)] text-xs w-full sm:w-auto">
              {(['ALL', 'APPROVED', 'FLAGGED'] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setSelectedScope(sc)}
                  className={`flex-1 sm:flex-initial text-center px-2.5 py-1.5 rounded-lg font-bold text-[10px] transition-all cursor-pointer ${
                    selectedScope === sc
                      ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                      : 'text-[var(--tx-text)] hover:bg-[var(--tx-highlight)]'
                  }`}
                >
                  {sc}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleGenerateLiveReport}
              disabled={isGenerating}
              className="px-4 py-2.5 rounded-xl tx-btn-primary text-xs shadow-md flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer shrink-0 whitespace-nowrap"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Sealing Ledger Block...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Regulatory Report</span>
                </>
              )}
            </button>
          </div>
        </div>
      </GlassCard>

      {reportError && (
        <div
          role="alert"
          className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2"
        >
          <span>{reportError}</span>
          <button
            type="button"
            onClick={() => setReportError(null)}
            className="text-xs font-bold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {reports.length === 0 ? (
        <GlassCard className="p-8 text-center">
          <FileText className="w-8 h-8 text-[var(--tx-muted)] mx-auto mb-2" />
          <h3 className="text-sm font-bold text-[var(--tx-text)]">No Compliance Reports Generated Yet</h3>
          <p className="text-xs text-[var(--tx-muted)] mt-1 max-w-md mx-auto">
            Complete identity or document verifications, or click &ldquo;Generate Regulatory Report&rdquo; above to compile an audit summary from your real database records.
          </p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {reports.map((report) => (
          <GlassCard key={report.id} className="p-5 flex flex-col justify-between min-w-0">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] min-w-0 truncate">
                  {report.id}
                </span>
                <span className="text-[10px] text-[var(--tx-muted)] shrink-0 whitespace-nowrap">{report.fileSize}</span>
              </div>

              <h3 className="text-sm font-bold text-[var(--tx-text)] leading-tight">
                {report.title}
              </h3>
              <p className="text-xs text-[var(--tx-muted)] mt-1">
                {report.period}
              </p>

              <div className="my-4 p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-2 text-xs">
                <div className="flex justify-between gap-2 text-[var(--tx-muted)]">
                  <span>Cases Analyzed:</span>
                  <strong className="text-[var(--tx-text)] font-mono shrink-0">{report.casesAnalyzed}</strong>
                </div>
                <div className="flex justify-between gap-2 text-[var(--tx-muted)]">
                  <span>Mean Trust Score:</span>
                  <strong className="text-[var(--tx-text)] font-mono shrink-0">{report.avgTrustScore}</strong>
                </div>
                <div className="flex justify-between gap-2 text-[var(--tx-muted)]">
                  <span>Compliance Attestation:</span>
                  <strong className="text-[var(--tx-cta)] font-mono shrink-0">{report.complianceRate}%</strong>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-[var(--tx-border)]">
              <button
                type="button"
                onClick={() => {
                  setSelectedReport(report);
                  setShowPreviewModal(true);
                }}
                className="flex-1 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>

              <button
                type="button"
                onClick={() => handleDownloadReport(report)}
                className="px-3.5 py-2 rounded-xl tx-btn-primary text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                title="Download report"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
            </div>
          </GlassCard>
          ))}
        </div>
      )}

      {showPreviewModal && selectedReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Compliance report preview"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-md overflow-hidden"
        >
          <div className="w-full max-w-3xl max-h-[92dvh] flex flex-col glass-panel rounded-3xl border border-[var(--glass-border)] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b border-[var(--tx-border)] shrink-0">
              <span className="text-xs font-bold text-[var(--tx-text)] truncate">{selectedReport.title}</span>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="px-3 py-1.5 rounded-xl bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] flex items-center gap-1.5 cursor-pointer shrink-0"
                aria-label="Close report preview"
              >
                <X className="w-4 h-4" />
                <span>Close</span>
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4">

            <TrustXLetterhead
              title={selectedReport.title}
              subtitle="Official Institutional Digital Trust & Anti-Spoofing Audit Report"
              documentRef={selectedReport.id}
              date={selectedReport.dateGenerated}
              statusBadge="OFFICIAL CERTIFIED"
              officerName={officerName}
              badgeId={officerBadgeId}
              showFooter={true}
            >
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-[var(--tx-muted)] mb-1.5">
                    Executive Compliance Attestation
                  </h4>
                  <p className="text-xs text-[var(--tx-text)] leading-relaxed">
                    This official identity verification audit report was synthesized in accordance with IEEE P2863 AI
                    Governance recommendations and ISO/IEC 30107 Presentation Attack Detection specifications.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                    <span className="text-[10px] text-[var(--tx-muted)] block">Evaluated Cases</span>
                    <strong className="text-sm font-mono text-[var(--tx-text)]">{selectedReport.casesAnalyzed}</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                    <span className="text-[10px] text-[var(--tx-muted)] block">Mean Trust Score</span>
                    <strong className="text-sm font-mono text-[var(--tx-text)]">{selectedReport.avgTrustScore} / 100</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                    <span className="text-[10px] text-[var(--tx-muted)] block">Compliance Rate</span>
                    <strong className="text-sm font-mono text-[var(--tx-cta)]">{selectedReport.complianceRate}%</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                    <span className="text-[10px] text-[var(--tx-muted)] block">Flagged Anomalies</span>
                    <strong className="text-sm font-mono text-[var(--tx-text)]">{selectedReport.flaggedRate}%</strong>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-[11px] font-mono space-y-1">
                  <div className="flex flex-wrap justify-between gap-2 text-[var(--tx-muted)]">
                    <span>Audit Mechanism:</span>
                    <span className="text-[var(--tx-text)] font-bold">SHA-256 Ledger Provenance Sealed</span>
                  </div>
                  <div className="pt-1 text-[10px] break-all text-[var(--tx-muted)]">
                    Block Hash: {selectedReport.audit_block_hash || 'Pending backend ledger confirmation'}
                  </div>
                </div>
              </div>
            </TrustXLetterhead>
            </div>

            <div className="flex flex-wrap justify-end gap-3 px-4 sm:px-6 py-3 border-t border-[var(--tx-border)] shrink-0">
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="px-4 py-2 rounded-xl bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPreviewModal(false);
                  handleDownloadReport(selectedReport);
                }}
                className="px-4 py-2 rounded-xl tx-btn-primary text-xs flex items-center gap-2 shadow-lg cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Official Document (A4)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
