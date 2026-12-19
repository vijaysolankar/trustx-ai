import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, FileCheck2, Search, Shield, X } from 'lucide-react';
import { CaseRecord } from '../../types';
import { NavTab } from './DesktopSidebar';
import { TierBadge } from '../ui/StatusBadge';

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  cases: CaseRecord[];
  onSelectCase: (caseRecord: CaseRecord) => void;
  onNavigateTab: (tab: NavTab) => void;
}

const QUICK_SECTIONS: Array<{ id: NavTab; label: string; keywords: string }> = [
  { id: 'overview', label: 'Officer Work Queue & Overview', keywords: 'dashboard queue home overview' },
  { id: 'cases', label: 'Verification Case Queue & Submissions', keywords: 'cases review queue pending flagged applicant' },
  { id: 'intake', label: 'Manual Identity Verification Intake', keywords: 'intake new upload verify' },
  { id: 'media-authenticity', label: 'AI Media & Document Lab', keywords: 'media forensics deepfake ocr' },
  { id: 'doc-forensics', label: 'Document Integrity & ELA Forensics', keywords: 'document ela forensics' },
  { id: 'emails', label: 'Official Notification Outbox', keywords: 'emails notifications outbox' },
  { id: 'audit', label: 'Cryptographic Audit Ledger', keywords: 'audit chain hash block ledger' },
  { id: 'reports', label: 'Compliance & Audit Reports', keywords: 'reports export compliance pdf' },
  { id: 'settings', label: 'Calibration & System Settings', keywords: 'settings weights thresholds' },
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  cases,
  onSelectCase,
  onNavigateTab,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 10);
    return () => clearTimeout(timer);
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedNav = QUICK_SECTIONS.filter(
      (s) => !q || s.label.toLowerCase().includes(q) || s.keywords.includes(q)
    ).map((s) => ({ type: 'nav' as const, section: s }));

    const matchedCases = (cases || [])
      .filter((c) => {
        if (!q) return true;
        return (
          c.case_id.toLowerCase().includes(q) ||
          (c.applicant_name || '').toLowerCase().includes(q) ||
          (c.dt_id || '').toLowerCase().includes(q) ||
          (c.credential_type || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 6)
      .map((c) => ({ type: 'case' as const, caseRecord: c }));

    return [...matchedCases, ...matchedNav];
  }, [query, cases]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (results.length > 0 ? (prev - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        const item = results[activeIndex];
        if (item.type === 'case') {
          onSelectCase(item.caseRecord);
        } else {
          onNavigateTab(item.section.id);
        }
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, results, activeIndex, onClose, onSelectCase, onNavigateTab]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-start justify-center pt-[12vh] px-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global quick search command palette"
        data-testid="command-palette"
        className="w-full max-w-xl rounded-2xl bg-[var(--tx-surface)] border border-[var(--tx-border-strong)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--tx-border)]">
          <Search className="w-4 h-4 text-[var(--tx-muted)] shrink-0" aria-hidden="true" />
          <label htmlFor="tx-command-search" className="sr-only">
            Search cases or jump to workspace section
          </label>
          <input
            ref={inputRef}
            id="tx-command-search"
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search Case ID, DT ID, applicant name, or section…"
            className="flex-1 bg-transparent text-sm text-[var(--tx-text)] placeholder:text-[var(--tx-muted)] focus:outline-none"
          />
          <kbd className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono rounded border border-[var(--tx-border)] text-[var(--tx-muted)]">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search palette"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-[var(--tx-muted)] hover:text-[var(--tx-text)] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <ul role="listbox" aria-label="Search results" className="max-h-80 overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <li className="px-4 py-6 text-center text-xs text-[var(--tx-muted)]">
              No matching cases or destinations for &ldquo;{query}&rdquo;.
            </li>
          ) : (
            results.map((item, idx) => {
              const selected = idx === activeIndex;
              if (item.type === 'case') {
                const c = item.caseRecord;
                return (
                  <li key={`case-${c.case_id}`} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCase(c);
                        onClose();
                      }}
                      className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left cursor-pointer ${
                        selected ? 'bg-[var(--tx-highlight)]' : 'hover:bg-[var(--tx-highlight)]/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileCheck2 className="w-4 h-4 text-[var(--tx-cta)] shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[var(--tx-text)] truncate">{c.applicant_name}</div>
                          <div className="text-[11px] font-mono text-[var(--tx-muted)] truncate">
                            {c.case_id} {c.dt_id ? `• ${c.dt_id}` : ''} • {c.credential_type}
                          </div>
                        </div>
                      </div>
                      <TierBadge tier={c.assessment.risk_tier} size="sm" />
                    </button>
                  </li>
                );
              }
              return (
                <li key={`nav-${item.section.id}`} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateTab(item.section.id);
                      onClose();
                    }}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left cursor-pointer ${
                      selected ? 'bg-[var(--tx-highlight)]' : 'hover:bg-[var(--tx-highlight)]/60'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 text-xs font-semibold text-[var(--tx-text)]">
                      <Shield className="w-4 h-4 text-[var(--tx-cta)] shrink-0" aria-hidden="true" />
                      {item.section.label}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--tx-muted)] shrink-0" aria-hidden="true" />
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
};
