import React, { useState, useEffect, useRef } from 'react';
import { Search, Loader2, X, FileCheck2, AlertCircle } from 'lucide-react';
import { searchCases } from '../../api';
import { CaseRecord } from '../../types';
import { StatusBadge } from '../ui/StatusBadge';

interface GlobalSearchBarProps {
  onSelectCase: (caseRecord: CaseRecord) => void;
  className?: string;
  isMobile?: boolean;
  onCloseMobile?: () => void;
}

export const GlobalSearchBar: React.FC<GlobalSearchBarProps> = ({
  onSelectCase,
  className = '',
  isMobile = false,
  onCloseMobile
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CaseRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setIsLoading(false);
      setError(null);
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }

    setIsLoading(true);
    setError(null);

    const timer = setTimeout(async () => {
      try {
        const data = await searchCases(trimmed, 8);
        setResults(data);
        setIsOpen(true);
        setActiveIndex(-1);
      } catch (err: any) {
        setError(err.message || 'Search query failed');
        setResults([]);
        setIsOpen(true);
      } finally {
        setIsLoading(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (caseRecord: CaseRecord) => {
    onSelectCase(caseRecord);
    setQuery('');
    setIsOpen(false);
    setActiveIndex(-1);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setQuery('');
      setIsOpen(false);
      inputRef.current?.blur();
      return;
    }

    if (!isOpen || results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev < results.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : results.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const targetCase = activeIndex >= 0 ? results[activeIndex] : results[0];
      if (targetCase) {
        handleSelect(targetCase);
      }
    }
  };

  useEffect(() => {
    if (activeIndex >= 0 && listRef.current) {
      const items = listRef.current.querySelectorAll('li');
      if (items[activeIndex]) {
        items[activeIndex].scrollIntoView({ block: 'nearest' });
      }
    }
  }, [activeIndex]);

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <div className="relative flex items-center w-full">
        <Search className="w-4 h-4 text-[var(--tx-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            if (query.trim() && (results.length > 0 || error)) {
              setIsOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={isMobile ? 'Search cases...' : 'Search by case ID, applicant name, doc #...'}
          aria-label="Search verification cases"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls="global-search-results"
          role="combobox"
          className="w-full pl-10 pr-9 py-2 text-base sm:text-xs rounded-xl glass-input focus:outline-none transition-all shadow-sm"
        />

        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
          {isLoading && (
            <Loader2 className="w-3.5 h-3.5 text-[var(--tx-cta)] animate-spin" />
          )}
          {!isLoading && query && (
            <button
              onClick={() => {
                setQuery('');
                setIsOpen(false);
                inputRef.current?.focus();
              }}
              className="p-1 rounded-md text-[var(--tx-muted)] hover:text-[var(--tx-text)] transition-colors"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {isOpen && (
        <div
          id="global-search-results"
          className="absolute left-0 right-0 top-full mt-2 z-50 rounded-2xl glass-panel border border-[var(--glass-border)] shadow-2xl overflow-hidden max-h-80 flex flex-col"
        >
          <div className="px-3.5 py-2 border-b border-[var(--tx-border)] text-[11px] font-bold text-[var(--tx-muted)] flex items-center justify-between">
            <span>
              {isLoading
                ? 'Searching verification ledger...'
                : results.length > 0
                ? `${results.length} matching case${results.length === 1 ? '' : 's'}`
                : 'Search results'}
            </span>
            <span className="text-[10px]">Esc to close</span>
          </div>

          <div className="overflow-y-auto overscroll-contain flex-1 divide-y divide-[color-mix(in_srgb,var(--tx-border)_40%,transparent)]">
            {error && (
              <div className="p-4 text-xs text-[var(--tx-cta)] font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {!isLoading && !error && results.length === 0 && query.trim() && (
              <div className="p-6 text-center text-xs text-[var(--tx-muted)]">
                <FileCheck2 className="w-7 h-7 mx-auto mb-2 opacity-60" />
                <p className="font-bold text-[var(--tx-text)]">No cases found</p>
                <p className="text-[11px] mt-0.5">
                  No verification cases matched &ldquo;{query.trim()}&rdquo;
                </p>
              </div>
            )}

            {!error && results.length > 0 && (
              <ul ref={listRef} role="listbox" className="p-1.5 space-y-1">
                {results.map((c, idx) => {
                  const isHighlighted = idx === activeIndex;
                  const score = c.assessment?.digital_trust_score ?? 0;

                  return (
                    <li
                      key={c.case_id}
                      role="option"
                      aria-selected={isHighlighted}
                      onClick={() => handleSelect(c)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`p-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-between gap-3 border ${
                        isHighlighted
                          ? 'bg-[var(--tx-highlight)] border-[var(--tx-border)] shadow-sm'
                          : 'hover:bg-[var(--tx-highlight)] border-transparent'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[var(--tx-text)] truncate">
                            {c.applicant_name}
                          </span>
                          <code className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[var(--tx-bg)] text-[var(--tx-cta)] border border-[var(--tx-border)] shrink-0">
                            {c.case_id}
                          </code>
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-[11px] text-[var(--tx-muted)]">
                          <span className="truncate">{c.credential_type}</span>
                          <span>•</span>
                          <span className="font-mono text-[10px] font-bold text-[var(--tx-text)]">
                            Score: {score.toFixed(0)}/100
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <StatusBadge status={c.status} size="sm" />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
