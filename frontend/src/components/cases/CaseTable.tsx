import React, { useState } from 'react';
import { GlassCard } from '../ui/GlassCard';
import { TierBadge, StatusBadge } from '../ui/StatusBadge';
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
  ShieldCheck,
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

  // Filter cases
  const filteredCases = cases.filter((c) => {
    if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
    if (tierFilter !== 'ALL' && c.assessment?.risk_tier !== tierFilter) return false;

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
    // Default by date
    const dateA = new Date(a.created_at).getTime();
    const dateB = new Date(b.created_at).getTime();
    return sortAsc ? dateA - dateB : dateB - dateA;
  });

  // Pagination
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
      {/* Table Header and Responsive Control Bar */}
      <div className="flex flex-col gap-3.5 mb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-text-primary">
                Live Intake Feed & Verification Queue
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/20 text-[#21D4FD] border border-[#21D4FD]/30">
                {filteredCases.length} Records
              </span>
            </div>
            <p className="text-[11px] text-text-secondary mt-0.5">
              Active credential verifications, multi-modal fraud scores & cryptographic IDs
            </p>
          </div>

          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="self-end sm:self-auto p-2 rounded-xl glass-card-interactive text-text-secondary hover:text-[#21D4FD] border border-glass-border flex items-center justify-center disabled:opacity-50 min-h-[38px] min-w-[38px]"
            title="Refresh cases from server"
            aria-label="Refresh cases"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#21D4FD]' : ''}`} />
          </button>
        </div>

        {/* Filter Controls: Flex-wrap safely without horizontal overflow */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          {/* Search Input */}
          <div className="sm:col-span-6 lg:col-span-6 relative">
            <Search className="w-3.5 h-3.5 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search applicant, case ID, DT ID..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl glass-input placeholder:text-text-secondary/60 focus:outline-none"
            />
          </div>

          {/* Status Dropdown */}
          <div className="grid grid-cols-2 gap-2 sm:col-span-6 lg:col-span-6">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-2.5 py-2 text-xs rounded-xl glass-input focus:outline-none bg-[#06101F]"
              aria-label="Filter by review status"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending Review</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="ESCALATED">Escalated</option>
            </select>

            {/* Risk Tier Dropdown */}
            <select
              value={tierFilter}
              onChange={(e) => {
                setTierFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-2.5 py-2 text-xs rounded-xl glass-input focus:outline-none bg-[#06101F]"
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

      {/* DESKTOP TABLE VIEW (Screens >= 768px): Refined spacious table with contained horizontal scrolling */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-glass-border">
        <table className="w-full text-left text-xs min-w-[760px]">
          <thead>
            <tr className="bg-[#0A1930]/90 text-text-secondary border-b border-glass-border uppercase tracking-wider text-[10px]">
              <th
                onClick={() => toggleSort('applicant')}
                className="py-3 px-4 font-bold cursor-pointer hover:text-white min-w-[220px]"
              >
                <div className="flex items-center gap-1.5">
                  <span>Applicant & Credential</span>
                  <ArrowUpDown className="w-3 h-3 text-[#21D4FD]" />
                </div>
              </th>
              <th
                onClick={() => toggleSort('score')}
                className="py-3 px-4 font-bold cursor-pointer hover:text-white min-w-[140px]"
              >
                <div className="flex items-center gap-1.5">
                  <span>Trust Score</span>
                  <ArrowUpDown className="w-3 h-3 text-[#21D4FD]" />
                </div>
              </th>
              <th className="py-3 px-4 font-bold min-w-[130px]">Risk Assessment</th>
              <th className="py-3 px-4 font-bold min-w-[110px]">Status</th>
              <th
                onClick={() => toggleSort('created_at')}
                className="py-3 px-4 font-bold cursor-pointer hover:text-white min-w-[120px]"
              >
                <div className="flex items-center gap-1.5">
                  <span>Timestamp</span>
                  <ArrowUpDown className="w-3 h-3 text-[#21D4FD]" />
                </div>
              </th>
              <th className="py-3 px-4 font-bold text-right min-w-[90px]">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-glass-border/30">
            {paginatedCases.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-text-secondary">
                  <div className="flex flex-col items-center justify-center">
                    <FileCheck2 className="w-8 h-8 text-slate-600 mb-2" />
                    <p className="text-sm font-semibold text-text-primary">No cases found</p>
                    <p className="text-xs text-text-secondary mt-0.5">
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

                return (
                  <tr
                    key={c.case_id}
                    onClick={() => onSelectCase(c)}
                    className="hover:bg-glass-hover/40 transition-colors cursor-pointer group"
                  >
                    {/* Applicant & Credential */}
                    <td className="py-3 px-4">
                      <div className="font-bold text-text-primary group-hover:text-[#21D4FD] transition-colors break-words">
                        {c.applicant_name}
                      </div>
                      <div className="text-[11px] text-text-secondary mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-slate-300">{c.credential_type}</span>
                        <span>•</span>
                        <code className="text-[#21D4FD]/90 text-[10px] bg-[#06101F] px-1.5 py-0.5 rounded border border-glass-border font-mono break-all select-all">
                          {c.case_id}
                        </code>
                        <span>•</span>
                        <span className="text-emerald-400 font-mono text-[10px] bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 break-all select-all">
                          {dtId}
                        </span>
                      </div>
                    </td>

                    {/* Trust Score & CI */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-baseline gap-1">
                        <span
                          className={`text-sm font-extrabold font-mono ${
                            score >= 80
                              ? 'text-emerald-400'
                              : score >= 60
                              ? 'text-[#21D4FD]'
                              : score >= 40
                              ? 'text-amber-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {score.toFixed(1)}
                        </span>
                        <span className="text-[10px] text-text-secondary">/100</span>
                      </div>
                      <div className="text-[10px] text-text-secondary mt-0.5 font-mono">
                        95% CI: [{ci?.ci_lower ?? 80}, {ci?.ci_upper ?? 95}]
                      </div>
                    </td>

                    {/* Risk Tier Badge */}
                    <td className="py-3 px-4">
                      <TierBadge tier={c.assessment?.risk_tier} size="sm" />
                    </td>

                    {/* Status Badge */}
                    <td className="py-3 px-4">
                      <StatusBadge status={c.status} size="sm" />
                    </td>

                    {/* Timestamp */}
                    <td className="py-3 px-4 text-[11px] text-text-secondary whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-500 shrink-0" />
                        <span>{c.created_at}</span>
                      </div>
                    </td>

                    {/* Action Button */}
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectCase(c);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-primary/15 text-[#21D4FD] border border-[#21D4FD]/30 hover:bg-primary hover:text-white transition-all shadow-sm"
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

      {/* MOBILE RESPONSIVE CARDS VIEW (Screens < 768px): Dedicated rich card layout */}
      <div className="md:hidden space-y-3">
        {paginatedCases.length === 0 ? (
          <div className="p-8 text-center text-text-secondary rounded-2xl glass-card border border-glass-border">
            <FileCheck2 className="w-8 h-8 text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-text-primary">No cases found</p>
            <p className="text-xs text-text-secondary mt-0.5">
              Try adjusting your filters or search terms.
            </p>
          </div>
        ) : (
          paginatedCases.map((c) => {
            const score = c.assessment?.digital_trust_score ?? 0;
            const ci = c.assessment?.confidence_interval;
            const dtId = getDtId(c);
            const isExpanded = !!expandedCardIds[c.case_id];

            return (
              <div
                key={c.case_id}
                onClick={() => onSelectCase(c)}
                className="p-3.5 rounded-2xl glass-card border border-glass-border hover:border-[#21D4FD]/50 transition-all cursor-pointer space-y-3 active:scale-[0.99]"
              >
                {/* Header: Name and non-colliding Badges */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-bold text-white break-words flex-1 min-w-0">
                      {c.applicant_name}
                    </h4>
                    {/* Score pill */}
                    <div className="flex items-baseline gap-1 shrink-0 px-2 py-0.5 rounded-lg bg-[#06101F] border border-glass-border">
                      <span
                        className={`text-xs font-extrabold font-mono ${
                          score >= 80
                            ? 'text-emerald-400'
                            : score >= 60
                            ? 'text-[#21D4FD]'
                            : score >= 40
                            ? 'text-amber-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {score.toFixed(1)}
                      </span>
                      <span className="text-[9px] text-text-secondary font-mono">/100</span>
                    </div>
                  </div>

                  {/* Badges strip with wrapping so they never collide */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={c.status} size="sm" />
                    <TierBadge tier={c.assessment?.risk_tier} size="sm" />
                  </div>
                </div>

                {/* Identity Metadata Grid */}
                <div className="p-2.5 rounded-xl bg-[#06101F]/70 border border-glass-border/60 text-[11px] space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-text-secondary">
                    <span>Credential:</span>
                    <strong className="text-slate-200">{c.credential_type}</strong>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-text-secondary text-[10px] uppercase font-semibold">Case ID:</span>
                    <code className="text-[#21D4FD] font-mono text-[10px] bg-[#0A1930] px-1.5 py-0.5 rounded border border-glass-border break-all select-all">
                      {c.case_id}
                    </code>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-text-secondary text-[10px] uppercase font-semibold">DT ID:</span>
                    <span className="text-emerald-400 font-mono text-[10px] bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 break-all select-all">
                      {dtId}
                    </span>
                  </div>

                  {ci && (
                    <div className="flex items-center justify-between gap-2 text-[10px] text-text-secondary pt-0.5 border-t border-glass-border/30">
                      <span>Confidence Interval:</span>
                      <span className="font-mono text-slate-300">
                        95% CI [{ci.ci_lower}, {ci.ci_upper}] (±{ci.margin} pts)
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 text-[10px] text-text-secondary pt-0.5">
                    <span>Timestamp:</span>
                    <span className="break-words font-mono text-slate-400">{c.created_at}</span>
                  </div>
                </div>

                {/* Expandable Secondary Forensic Signals */}
                {isExpanded && (
                  <div className="p-2.5 rounded-xl bg-[#0A1930]/90 border border-glass-border/50 text-[11px] space-y-2 animate-fadeIn">
                    <div className="text-[10px] uppercase font-bold text-text-secondary tracking-wider">
                      Forensic Inspection Signals
                    </div>

                    {c.assessment?.document_forensics && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-text-secondary flex items-center gap-1">
                          <FileText className="w-3 h-3 text-[#21D4FD]" /> Doc Tamper Risk:
                        </span>
                        <strong className={`font-mono ${c.assessment.document_forensics.tamper_risk_score > 40 ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {c.assessment.document_forensics.tamper_risk_score}%
                        </strong>
                      </div>
                    )}

                    {c.assessment?.biometric_verification && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-text-secondary flex items-center gap-1">
                          <ScanFace className="w-3 h-3 text-purple-400" /> Biometric Match:
                        </span>
                        <strong className="font-mono text-emerald-400">
                          {c.assessment.biometric_verification.biometric_match_confidence}%
                        </strong>
                      </div>
                    )}

                    {c.assessment?.recommended_action && (
                      <div className="pt-1 text-[10px] text-slate-300 border-t border-glass-border/30 leading-snug">
                        <strong>Policy:</strong> {c.assessment.recommended_action}
                      </div>
                    )}

                    {c.reviewer_notes && (
                      <div className="pt-1 text-[10px] text-amber-300/90 border-t border-glass-border/30 leading-snug">
                        <strong>Reviewer Note:</strong> {c.reviewer_notes}
                      </div>
                    )}
                  </div>
                )}

                {/* Card Action Footer */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-glass-border/40">
                  <button
                    type="button"
                    onClick={(e) => toggleExpandCard(c.case_id, e)}
                    className="text-[11px] text-text-secondary hover:text-white flex items-center gap-1 py-1 px-2 rounded-lg hover:bg-slate-800/50 transition-colors"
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
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-primary/20 text-[#21D4FD] border border-[#21D4FD]/40 hover:bg-primary hover:text-white transition-all shadow-sm"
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
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-4 mt-2 text-xs text-text-secondary border-t border-glass-border/40">
          <span className="text-[11px] text-center sm:text-left">
            Showing {(currentPage - 1) * itemsPerPage + 1} -{' '}
            {Math.min(currentPage * itemsPerPage, sortedCases.length)} of {sortedCases.length} cases
          </span>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-2 rounded-xl glass-card disabled:opacity-40 min-h-[36px] min-w-[36px] flex items-center justify-center hover:text-white transition-colors"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1.5 rounded-lg bg-[#06101F] border border-glass-border font-semibold text-text-primary text-xs">
              {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-2 rounded-xl glass-card disabled:opacity-40 min-h-[36px] min-w-[36px] flex items-center justify-center hover:text-white transition-colors"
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
