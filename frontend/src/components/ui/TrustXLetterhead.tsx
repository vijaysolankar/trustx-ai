import React from 'react';
import { TrustXLogo } from './TrustXLogo';
import { ShieldCheck, Calendar, FileText, CheckCircle2 } from 'lucide-react';

export interface TrustXLetterheadProps {
  title?: string;
  documentTitle?: string;
  subtitle?: string;
  documentRef?: string;
  caseId?: string;
  date?: string;
  statusBadge?: string;
  classification?: string;
  officerName?: string;
  badgeId?: string;
  showFooter?: boolean;
  pageNumber?: number | string;
  totalPages?: number | string;
  children?: React.ReactNode;
  className?: string;
}

export const TrustXLetterhead: React.FC<TrustXLetterheadProps> = ({
  title = 'Institutional Digital Trust Verification Report',
  documentTitle,
  subtitle = 'Multi-Modal Forensic Assessment & Cryptographic Audit Attestation',
  documentRef = 'REP-TRUSTX-2026',
  caseId,
  date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
  statusBadge = 'OFFICIAL CERTIFIED',
  classification = 'Institutional Confidential / Academic Research',
  officerName = 'Dr. Aria Chen',
  badgeId = 'AUTH-9921',
  showFooter = true,
  pageNumber,
  totalPages,
  children,
  className = ''
}) => {
  const displayTitle = documentTitle || title;
  const displayRef = caseId || documentRef;
  return (
    <div
      className={`trustx-letterhead-document bg-white dark:bg-[#071324] text-slate-900 dark:text-slate-100 p-6 sm:p-10 rounded-2xl border border-slate-200 dark:border-glass-border shadow-xl print:p-0 print:border-none print:shadow-none print:bg-white print:text-black ${className}`}
    >
      {/* ===================== LETTERHEAD HEADER ===================== */}
      <header className="trustx-letterhead-header pb-5 border-b border-slate-200 dark:border-glass-border">
        {/* Top Row: Logo & Official Badge */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <TrustXLogo variant="full" size="lg" theme="auto" showTagline={true} />
          </div>

          <div className="text-left sm:text-right shrink-0">
            <span className="inline-block px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30 print:border-slate-400 print:text-slate-800">
              {statusBadge}
            </span>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-mono">
              {classification}
            </p>
          </div>
        </div>

        {/* Thin Brand Gradient Accent Divider */}
        <div className="h-[2px] w-full bg-gradient-to-r from-[#21D4FD] via-[#1687FF] to-[#7965FF] mt-4 mb-4" />

        {/* Secondary Row: Document Title, Reference, and Date */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-2 text-xs">
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
              {displayTitle}
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-1 md:mt-0">
            <div className="flex items-center gap-1">
              <FileText className="w-3.5 h-3.5 text-[#1687FF]" />
              <span>REF: <strong>{displayRef}</strong></span>
            </div>
            <span>•</span>
            <div className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#21D4FD]" />
              <span>{date}</span>
            </div>
          </div>
        </div>
      </header>

      {/* ===================== DOCUMENT BODY CONTENT ===================== */}
      {children && (
        <main className="trustx-letterhead-body py-6 space-y-5 text-xs sm:text-sm leading-relaxed">
          {children}
        </main>
      )}

      {/* ===================== LETTERHEAD FOOTER ===================== */}
      {showFooter && (
        <footer className="trustx-letterhead-footer pt-5 mt-6 border-t border-slate-200 dark:border-glass-border">
          {/* Thin Accent Divider */}
          <div className="h-[1px] w-full bg-gradient-to-r from-[#21D4FD]/60 via-[#1687FF]/60 to-transparent mb-3" />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <div>
              <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
                <span>TrustX AI</span>
                <span>•</span>
                <span className="font-normal text-slate-500 dark:text-slate-400">
                  Digital Trust. Safer Tomorrow.
                </span>
              </div>
              <div className="mt-0.5 text-[10px]">
                Cryptographic Attestation & Multi-Modal Fusion Ledger • Lead Engineer:{' '}
                <a
                  href="mailto:vijaysolankar.ce@gmail.com"
                  className="text-[#1687FF] hover:underline"
                >
                  vijaysolankar.ce@gmail.com
                </a>
              </div>
            </div>

            <div className="text-left sm:text-right font-mono text-[10px]">
              <div>Officer: {officerName} ({badgeId})</div>
              {pageNumber && (
                <div className="mt-0.5 text-slate-400">
                  Page {pageNumber} {totalPages ? `of ${totalPages}` : ''}
                </div>
              )}
            </div>
          </div>
        </footer>
      )}
    </div>
  );
};
export default TrustXLetterhead;
