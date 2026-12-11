import React from 'react';
import { TrustXLogo } from './TrustXLogo';
import { Calendar, FileText } from 'lucide-react';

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
  officerName = 'TrustX Verification Officer',
  badgeId = 'TRUSTX-USR',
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
      className={`trustx-letterhead-document bg-[var(--tx-surface)] text-[var(--tx-text)] p-6 sm:p-10 rounded-2xl border border-[var(--tx-border)] shadow-xl print:p-0 print:border-none print:shadow-none ${className}`}
    >
      <header className="trustx-letterhead-header pb-5 border-b border-[var(--tx-border)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <TrustXLogo variant="full" size="lg" theme="auto" showTagline={true} />
          </div>

          <div className="text-left sm:text-right shrink-0">
            <span className="inline-block px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
              {statusBadge}
            </span>
            <p className="text-[10px] text-[var(--tx-muted)] mt-1 font-mono">
              {classification}
            </p>
          </div>
        </div>

        <div className="h-[2px] w-full bg-[var(--tx-cta)] mt-4 mb-4" />

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-2 text-xs">
          <div>
            <h2 className="text-base sm:text-lg font-black text-[var(--tx-text)] tracking-tight">
              {displayTitle}
            </h2>
            {subtitle && (
              <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--tx-muted)] font-mono mt-1 md:mt-0">
            <div className="flex items-center gap-1">
              <FileText className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
              <span>REF: <strong className="text-[var(--tx-text)]">{displayRef}</strong></span>
            </div>
            <span>•</span>
            <div className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
              <span>{date}</span>
            </div>
          </div>
        </div>
      </header>

      {children && (
        <main className="trustx-letterhead-body py-6 space-y-5 text-xs sm:text-sm leading-relaxed">
          {children}
        </main>
      )}

      {showFooter && (
        <footer className="trustx-letterhead-footer pt-5 mt-6 border-t border-[var(--tx-border)]">
          <div className="h-[1px] w-full bg-[var(--tx-cta)] opacity-60 mb-3" />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[var(--tx-muted)]">
            <div>
              <div className="flex items-center gap-1.5 font-bold text-[var(--tx-text)]">
                <span>TrustX AI</span>
                <span>•</span>
                <span className="font-normal text-[var(--tx-muted)]">
                  Digital Trust. Safer Tomorrow.
                </span>
              </div>
              <div className="mt-0.5 text-[10px]">
                Cryptographic Attestation & Multi-Modal Fusion Ledger • Lead Engineer:{' '}
                <a
                  href="mailto:vijaysolankar.ce@gmail.com"
                  className="text-[var(--tx-cta)] font-semibold hover:underline"
                >
                  vijaysolankar.ce@gmail.com
                </a>
              </div>
            </div>

            <div className="text-left sm:text-right font-mono text-[10px]">
              <div>Officer: {officerName} ({badgeId})</div>
              {pageNumber && (
                <div className="mt-0.5">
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
