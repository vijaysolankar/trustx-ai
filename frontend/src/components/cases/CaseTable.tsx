import React, { useState } from 'react';
import { GlassCard } from '../ui/GlassCard';
import {
  TierBadge,
  StatusBadge,
  CaseQueueStatusPill,
  CaseQueueStatus,
  getCaseQueueStatus
} from '../ui/StatusBadge';
import {
  Search,
  ArrowUpDown,
  ExternalLink,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  FileCheck2,
  Clock,
  ScanFace,
  FileText
} from 'lucide-react';
import { CaseRecord } from '../../types';

interface CaseTableProps {
  cases: CaseRecord[];
  onSelectCase: (caseRecord: CaseRecord) => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
  initialStatusFilter?: string;
}

export const CaseTable: React.FC<CaseTableProps> = ({
  cases,
  onSelectCase,
  onRefresh,
  isRefreshing = false,
  initialStatusFilter = 'ALL'
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter);
  const [queueStatusFilter, setQueueStatusFilter] = useState<'ALL' | CaseQueueStatus>('ALL');
  const [tierFilter, setTierFilter] = useState<string>('ALL');
  const [sortField, setSortField] = useState<'created_at' | 'score' | 'applicant'>('created_at');
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({});
  const itemsPerPage = 8;

  React.useEffect(() => {
    if (initialStatusFilter) {
      setStatusFilter(initialStatusFilter);
      setCurrentPage(1);
    }
  }, [initialStatusFilter]);

  const toggleExpandCard = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedCardIds((prev) => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // Queue pill counts
  const consistentCount = cases.filter((c) => getCaseQueueStatus(c) === 'CONSISTENT_LOW_RISK').length;
  const flaggedCount = cases.filter((c) => getCaseQueueStatus(c) === 'FLAGGED_REVIEW_REQUIRED').length;
  const incompleteCount = cases.filter((c) => getCaseQueueStatus(c) === 'INCOMPLETE_REVIEW_REQUIRED').length;

  // Filter cases
  const filteredCases = cases.filter((c) => {
    if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
    if (tierFilter !== 'ALL' && c.assessment?.risk_tier !== tierFilter) return false;
    if (queueStatusFilter !== 'ALL' && getCaseQueueStatus(c) !== queueStatusFilter) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchId = c.case_id.toLowerCase().includes(q);
      const matchName = c.applicant_name.toLowerCase().includes(q);
      const matchCred = c.credential_type.toLowerCase().includes(q);
      const matchDt = (c.dt_id || '').toLowerCase().includes(q);
      if (!matchId && !matchName && !matchCred && !matchDt) return false;
    }
    return true;
  });

  // Sort cases
  const sortedCases = [...filteredCases].sort((a, b) => {
    if (sortField === 'score') {
      const scoreA = a.assessment?.digital_trust_score ?? 0;
      const scoreB = b.assessment?.digital_trust_score ?? 0;
      return sortAsc ? scoreA - scoreB : scoreB - scoreA;
    }
    if (sortField === 'applicant') {
      return sortAsc
        ? a.applicant_name.localeCompare(b.applicant_name)
        : b.applicant_name.localeCompare(a.applicant_name);
    }
    const dateA = new Date(a.created_at).getTime();
    const dateB = new Date(b.created_at).getTime();
    return sortAsc ? dateA - dateB : dateB - dateA;
  });

  const totalPages = Math.ceil(sortedCases.length / itemsPerPage) || 1;
  const paginatedCases = sortedCases.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const toggleSort = (field: 'created_at' | 'score' | 'applicant') => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const getDtId = (c: CaseRecord) => {
    return (
      c.dt_id ||
      c.identity_verification?.dt_id ||
      `DT-${c.case_id.replace(/^CASE-/, '').slice(0, 4)}-${c.case_id.replace(/^CASE-/, '').slice(4, 8)}`
    );
  };

  return (
    <GlassCard className="p-4 sm:p-5 md:p-6 flex flex-col justify-between w-full overflow-hidden">
      <div className="flex flex-col gap-3.5 mb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-extrabold text-[var(--tx-text)]">
                Reviewer Case Queue &amp; Live Intake Feed
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
                {filteredCases.length} Records
              </span>
            </div>
            <p className="text-[11px] text-[var(--tx-muted)] mt-0.5">
              Active credential verifications, queue triage pills, multi-modal fraud scores &amp; cryptographic IDs
            </p>
          </div>

          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="self-end sm:self-auto p-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] flex items-center justify-center disabled:opacity-50 min-h-[38px] min-w-[38px] cursor-pointer"
            title="Refresh cases from server"
            aria-label="Refresh cases"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[var(--tx-cta)]' : ''}`} />
          </button>
        </div>

        {/* Queue Status Quick Filter Chips */}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter queue by verification status pill">
          <button
            type="button"
            onClick={() => {
              setQueueStatusFilter('ALL');
              setCurrentPage(1);
            }}
            className={`px-2.5 py-1 rounded-full text-[10px] font-bold border border-[var(--tx-border)] cursor-pointer transition-colors ${
              queueStatusFilter === 'ALL'
                ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                : 'bg-[var(--tx-bg)] text-[var(--tx-text)] hover:bg-[var(--tx-highlight)]'
            }`}
          >
            All Queue ({cases.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setQueueStatusFilter('CONSISTENT_LOW_RISK');
              setCurrentPage(1);
            }}
            className={`px-2.5 py-1 rounded-full text-[10px] font-bold font-mono border border-[var(--tx-border)] cursor-pointer transition-colors ${
              queueStatusFilter === 'CONSISTENT_LOW_RISK'
                ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                : 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
            }`}
          >
            CONSISTENT_LOW_RISK ({consistentCount})
          </button>
          <button
            type="button"
            onClick={() => {
              setQueueStatusFilter('FLAGGED_REVIEW_REQUIRED');
              setCurrentPage(1);
            }}
            className={`px-2.5 py-1 rounded-full text-[10px] font-bold font-mono border border-[var(--tx-border)] cursor-pointer transition-colors ${
              queueStatusFilter === 'FLAGGED_REVIEW_REQUIRED'
                ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                : 'bg-[var(--tx-bg)] text-[var(--tx-text)] hover:bg-[var(--tx-highlight)]'
            }`}
          >
            FLAGGED_REVIEW_REQUIRED ({flaggedCount})
          </button>
          <button
            type="button"
            onClick={() => {
              setQueueStatusFilter('INCOMPLETE_REVIEW_REQUIRED');
              setCurrentPage(1);
            }}
            className={`px-2.5 py-1 rounded-full text-[10px] font-bold font-mono border border-[var(--tx-border)] cursor-pointer transition-colors ${
              queueStatusFilter === 'INCOMPLETE_REVIEW_REQUIRED'
                ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                : 'tx-badge-warning'
            }`}
          >
            INCOMPLETE_REVIEW_REQUIRED ({incompleteCount})
          </button>
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-6 lg:col-span-6 relative">
            <Search className="w-3.5 h-3.5 text-[var(--tx-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search applicant, case ID, DT ID..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl glass-input focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:col-span-6 lg:col-span-6">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full min-w-0 px-2.5 py-2 text-xs rounded-xl glass-input focus:outline-none cursor-pointer"
              aria-label="Filter by review status"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending Review</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="ESCALATED">Escalated</option>
            </select>

            <select
              value={tierFilter}
              onChange={(e) => {
                setTierFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full min-w-0 px-2.5 py-2 text-xs rounded-xl glass-input focus:outline-none cursor-pointer"
              aria-label="Filter by risk tier"
            >
              <option value="ALL">All Risk Tiers</option>
              <option value="LOW_RISK_FAST_TRACK">Low Risk (Fast Track)</option>
              <option value="MODERATE_RISK_REVIEW">Moderate Risk</option>
              <option value="HIGH_RISK_FLAG">High Risk</option>
              <option value="CRITICAL_ANOMALY">Critical Anomaly</option>
            </select>
          </div>
        </div>
      </div>

      {/* DESKTOP TABLE VIEW */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-[var(--tx-border)]">
        <table className="w-full text-left text-xs min-w-[780px] bg-[var(--tx-surface)]">
          <thead>
            <tr className="bg-[var(--tx-bg)] text-[var(--tx-text)] border-b border-[var(--tx-border)] uppercase tracking-wider text-[10px]">
              <th
                onClick={() => toggleSort('applicant')}
                className="py-3 px-4 font-bold cursor-pointer hover:bg-[var(--tx-highlight)] min-w-[220px]"
              >
                <div className="flex items-center gap-1.5">
                  <span>Applicant &amp; Credential</span>
                  <ArrowUpDown className="w-3 h-3 text-[var(--tx-cta)]" />
                </div>
              </th>
              <th
                onClick={() => toggleSort('score')}
                className="py-3 px-4 font-bold cursor-pointer hover:bg-[var(--tx-highlight)] min-w-[140px]"
              >
                <div className="flex items-center gap-1.5">
                  <span>Trust Score</span>
                  <ArrowUpDown className="w-3 h-3 text-[var(--tx-cta)]" />
                </div>
              </th>
              <th className="py-3 px-4 font-bold min-w-[190px]">Queue Triage &amp; Risk</th>
              <th className="py-3 px-4 font-bold min-w-[110px]">Review Status</th>
              <th
                onClick={() => toggleSort('created_at')}
                className="py-3 px-4 font-bold cursor-pointer hover:bg-[var(--tx-highlight)] min-w-[120px]"
              >
                <div className="flex items-center gap-1.5">
                  <span>Timestamp</span>
                  <ArrowUpDown className="w-3 h-3 text-[var(--tx-cta)]" />
                </div>
              </th>
              <th className="py-3 px-4 font-bold text-right min-w-[90px]">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[color-mix(in_srgb,var(--tx-border)_35%,transparent)]">
            {paginatedCases.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[var(--tx-muted)]">
                  <div className="flex flex-col items-center justify-center">
                    <FileCheck2 className="w-8 h-8 mb-2 opacity-70" />
                    <p className="text-sm font-bold text-[var(--tx-text)]">No cases found</p>
                    <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                      Try adjusting your filters or search terms.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedCases.map((c) => {
                const score = c.assessment?.digital_trust_score ?? 0;
                const ci = c.assessment?.confidence_interval;
                const dtId = getDtId(c);
                const queueStatus = getCaseQueueStatus(c);

                return (
                  <tr
                    key={c.case_id}
                    onClick={() => onSelectCase(c)}
                    className="hover:bg-[var(--tx-highlight)] transition-colors cursor-pointer group"
                  >
                    <td className="py-3 px-4">
                      <div className="font-bold text-[var(--tx-text)] break-words">
                        {c.applicant_name}
                      </div>
                      <div className="text-[11px] text-[var(--tx-muted)] mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[var(--tx-text)]">{c.credential_type}</span>
                        <span>•</span>
                        <code className="text-[var(--tx-cta)] text-[10px] bg-[var(--tx-bg)] px-1.5 py-0.5 rounded border border-[var(--tx-border)] font-mono font-bold break-all select-all">
                          {c.case_id}
                        </code>
                        <span>•</span>
                        <span className="text-[var(--tx-text)] font-mono font-bold text-[10px] bg-[var(--tx-bg)] px-1.5 py-0.5 rounded border border-[var(--tx-border)] break-all select-all">
                          {dtId}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-baseline gap-1">
                        <span className="text-sm font-extrabold font-mono text-[var(--tx-text)]">
                          {score.toFixed(1)}
                        </span>
                        <span className="text-[10px] text-[var(--tx-muted)]">/100</span>
                      </div>
                      {ci ? (
                        <div className="text-[10px] text-[var(--tx-muted)] mt-0.5 font-mono">
                          95% CI: [{ci.ci_lower}, {ci.ci_upper}]
                        </div>
                      ) : (
                        <div className="text-[10px] text-[var(--tx-muted)] mt-0.5 font-mono">
                          95% CI: Pending
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 space-y-1">
                      <div>
                        <CaseQueueStatusPill status={queueStatus} size="sm" />
                      </div>
                      <div>
                        <TierBadge tier={c.assessment?.risk_tier} size="sm" />
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <StatusBadge status={c.status} size="sm" />
                    </td>

                    <td className="py-3 px-4 text-[11px] text-[var(--tx-muted)] whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>{c.created_at}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectCase(c);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs tx-btn-primary shadow-sm cursor-pointer"
                        title={`Inspect Case ${c.case_id}`}
                      >
                        <span>Forensics</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* MOBILE RESPONSIVE CARDS VIEW */}
      <div className="md:hidden space-y-3">
        {paginatedCases.length === 0 ? (
          <div className="p-8 text-center text-[var(--tx-muted)] rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
            <FileCheck2 className="w-8 h-8 mx-auto mb-2 opacity-70" />
            <p className="text-sm font-bold text-[var(--tx-text)]">No cases found</p>
            <p className="text-xs mt-0.5">Try adjusting your filters or search terms.</p>
          </div>
        ) : (
          paginatedCases.map((c) => {
            const score = c.assessment?.digital_trust_score ?? 0;
            const ci = c.assessment?.confidence_interval;
            const dtId = getDtId(c);
            const isExpanded = !!expandedCardIds[c.case_id];
            const queueStatus = getCaseQueueStatus(c);

            return (
              <div
                key={c.case_id}
                onClick={() => onSelectCase(c)}
                className="p-3.5 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] hover:bg-[var(--tx-highlight)] transition-all cursor-pointer space-y-3"
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-bold text-[var(--tx-text)] break-words flex-1 min-w-0">
                      {c.applicant_name}
                    </h4>
                    <div className="flex items-baseline gap-1 shrink-0 px-2 py-0.5 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="text-xs font-extrabold font-mono text-[var(--tx-text)]">
                        {score.toFixed(1)}
                      </span>
                      <span className="text-[9px] text-[var(--tx-muted)] font-mono">/100</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <CaseQueueStatusPill status={queueStatus} size="sm" />
                    <StatusBadge status={c.status} size="sm" />
                    <TierBadge tier={c.assessment?.risk_tier} size="sm" />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[11px] space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[var(--tx-muted)]">
                    <span className="shrink-0">Credential:</span>
                    <strong className="text-[var(--tx-text)] min-w-0 text-right truncate">{c.credential_type}</strong>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--tx-muted)] text-[10px] uppercase font-bold shrink-0">Case ID:</span>
                    <code className="text-[var(--tx-cta)] font-mono font-bold text-[10px] bg-[var(--tx-bg)] px-1.5 py-0.5 rounded border border-[var(--tx-border)] break-all select-all text-right">
                      {c.case_id}
                    </code>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--tx-muted)] text-[10px] uppercase font-bold shrink-0">DT ID:</span>
                    <span className="text-[var(--tx-text)] font-mono font-bold text-[10px] bg-[var(--tx-bg)] px-1.5 py-0.5 rounded border border-[var(--tx-border)] break-all select-all text-right">
                      {dtId}
                    </span>
                  </div>

                  {ci && (
                    <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--tx-muted)] pt-0.5 border-t border-[var(--tx-border)]">
                      <span className="shrink-0">Confidence Interval:</span>
                      <span className="font-mono font-semibold text-[var(--tx-text)] text-right">
                        95% CI [{ci.ci_lower}, {ci.ci_upper}] (±{ci.margin} pts)
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--tx-muted)] pt-0.5">
                    <span className="shrink-0">Timestamp:</span>
                    <span className="break-words font-mono min-w-0 text-right">{c.created_at}</span>
                  </div>
                </div>

                {isExpanded && (
                  <div className="p-2.5 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[11px] space-y-2">
                    <div className="text-[10px] uppercase font-bold text-[var(--tx-muted)] tracking-wider">
                      Forensic Inspection Signals
                    </div>

                    {c.assessment?.document_forensics && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--tx-muted)] flex items-center gap-1">
                          <FileText className="w-3 h-3 text-[var(--tx-cta)]" /> Doc Tamper Risk:
                        </span>
                        <strong className="font-mono text-[var(--tx-text)]">
                          {c.assessment.document_forensics.tamper_risk_score}%
                        </strong>
                      </div>
                    )}

                    {c.assessment?.biometric_verification && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--tx-muted)] flex items-center gap-1">
                          <ScanFace className="w-3 h-3 text-[var(--tx-cta)]" /> Biometric Match:
                        </span>
                        <strong className="font-mono text-[var(--tx-text)]">
                          {c.assessment.biometric_verification.biometric_match_confidence}%
                        </strong>
                      </div>
                    )}

                    {c.assessment?.recommended_action && (
                      <div className="pt-1 text-[10px] text-[var(--tx-text)] border-t border-[var(--tx-border)] leading-snug">
                        <strong>Policy:</strong> {c.assessment.recommended_action}
                      </div>
                    )}

                    {c.reviewer_notes && (
                      <div className="pt-1 text-[10px] text-[var(--tx-text)] border-t border-[var(--tx-border)] leading-snug">
                        <strong>Reviewer Note:</strong> {c.reviewer_notes}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--tx-border)]">
                  <button
                    type="button"
                    onClick={(e) => toggleExpandCard(c.case_id, e)}
                    className="text-xs font-bold text-[var(--tx-text)] flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] hover:bg-[var(--tx-highlight)] transition-colors cursor-pointer"
                  >
                    <span>{isExpanded ? 'Hide Signals' : 'Details & Signals'}</span>
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectCase(c);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs tx-btn-primary shadow-sm cursor-pointer"
                  >
                    <span>Forensics</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-4 mt-2 text-xs text-[var(--tx-muted)] border-t border-[var(--tx-border)]">
          <span className="text-[11px] text-center sm:text-left">
            Showing {(currentPage - 1) * itemsPerPage + 1} -{' '}
            {Math.min(currentPage * itemsPerPage, sortedCases.length)} of {sortedCases.length} cases
          </span>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] disabled:opacity-40 min-h-[36px] min-w-[36px] flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1.5 rounded-lg bg-[var(--tx-bg)] border border-[var(--tx-border)] font-bold text-[var(--tx-text)] text-xs">
              {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] disabled:opacity-40 min-h-[36px] min-w-[36px] flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </GlassCard>
  );
};
