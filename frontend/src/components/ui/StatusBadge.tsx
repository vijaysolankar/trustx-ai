import React from 'react';
import { CaseRecord, RiskTier, ReviewAction } from '../../types';
import { ShieldAlert, AlertTriangle, Clock, CheckCircle2, FileWarning, XCircle } from 'lucide-react';

export type CaseQueueStatus =
  | 'CONSISTENT_LOW_RISK'
  | 'FLAGGED_REVIEW_REQUIRED'
  | 'INCOMPLETE_REVIEW_REQUIRED';

export function getCaseQueueStatus(c: CaseRecord): CaseQueueStatus {
  const idVer = c.identity_verification;
  if (
    c.status === 'REQUEST_ADDITIONAL_EVIDENCE' ||
    !c.assessment ||
    (idVer && (idVer.missing_fields_count > 0 || idVer.inconclusive_fields_count > 0))
  ) {
    return 'INCOMPLETE_REVIEW_REQUIRED';
  }

  const tier = c.assessment?.risk_tier as string | undefined;
  const isLowTier = tier === 'LOW_RISK_FAST_TRACK' || tier === 'LOW_RISK_CLEAR';

  if (
    c.status === 'REJECTED' ||
    c.status === 'ESCALATED' ||
    c.assessment?.human_review_required ||
    tier === 'HIGH_RISK_FLAG' ||
    tier === 'CRITICAL_ANOMALY' ||
    tier === 'MODERATE_RISK_REVIEW' ||
    (idVer && (idVer.mismatched_fields_count > 0 || (idVer.contradictions?.length ?? 0) > 0)) ||
    (c.status === 'PENDING' && !isLowTier)
  ) {
    return 'FLAGGED_REVIEW_REQUIRED';
  }

  return 'CONSISTENT_LOW_RISK';
}

interface CaseQueueStatusPillProps {
  status: CaseQueueStatus;
  size?: 'sm' | 'md';
}

export const CaseQueueStatusPill: React.FC<CaseQueueStatusPillProps> = ({
  status,
  size = 'sm'
}) => {
  const sizeClasses = size === 'sm' ? 'text-[10px] px-2.5 py-0.5 gap-1' : 'text-xs px-3 py-1 gap-1.5';

  switch (status) {
    case 'CONSISTENT_LOW_RISK':
      return (
        <span
          data-status-pill="CONSISTENT_LOW_RISK"
          className={`inline-flex items-center font-extrabold font-mono rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] whitespace-nowrap ${sizeClasses}`}
        >
          <CheckCircle2 className="w-3 h-3 shrink-0" />
          <span>CONSISTENT_LOW_RISK</span>
        </span>
      );
    case 'INCOMPLETE_REVIEW_REQUIRED':
      return (
        <span
          data-status-pill="INCOMPLETE_REVIEW_REQUIRED"
          className={`inline-flex items-center font-extrabold font-mono rounded-full bg-[var(--tx-warning)] text-[var(--tx-warning-text)] border border-[var(--tx-border)] whitespace-nowrap ${sizeClasses}`}
        >
          <FileWarning className="w-3 h-3 shrink-0" />
          <span>INCOMPLETE_REVIEW_REQUIRED</span>
        </span>
      );
    case 'FLAGGED_REVIEW_REQUIRED':
    default:
      return (
        <span
          data-status-pill="FLAGGED_REVIEW_REQUIRED"
          className={`inline-flex items-center font-extrabold font-mono rounded-full bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)] whitespace-nowrap ${sizeClasses}`}
        >
          <AlertTriangle className="w-3 h-3 shrink-0" />
          <span>FLAGGED_REVIEW_REQUIRED</span>
        </span>
      );
  }
};

interface TierBadgeProps {
  tier: RiskTier;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
}

export const TierBadge: React.FC<TierBadgeProps> = ({ tier, size = 'md', showIcon = true }) => {
  const sizeClasses = {
    sm: 'text-[10px] px-2 py-0.5 gap-1',
    md: 'text-xs px-2.5 py-1 gap-1.5',
    lg: 'text-sm px-3.5 py-1.5 gap-2'
  }[size];

  switch (tier) {
    case 'LOW_RISK_FAST_TRACK':
      return (
        <span
          aria-label="Risk tier: Low"
          className={`inline-flex items-center font-bold rounded-full bg-emerald-100 text-emerald-900 border border-emerald-500 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-500 shrink-0 whitespace-nowrap ${sizeClasses}`}
        >
          {showIcon && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
          <span>Low</span>
        </span>
      );
    case 'MODERATE_RISK_REVIEW':
      return (
        <span
          aria-label="Risk tier: Moderate"
          className={`inline-flex items-center font-bold rounded-full bg-amber-100 text-amber-900 border border-amber-500 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-500 shrink-0 whitespace-nowrap ${sizeClasses}`}
        >
          {showIcon && <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
          <span>Moderate</span>
        </span>
      );
    case 'HIGH_RISK_FLAG':
      return (
        <span
          aria-label="Risk tier: High"
          className={`inline-flex items-center font-bold rounded-full bg-orange-100 text-orange-950 border border-orange-500 dark:bg-orange-950 dark:text-orange-200 dark:border-orange-500 shrink-0 whitespace-nowrap ${sizeClasses}`}
        >
          {showIcon && <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
          <span>High</span>
        </span>
      );
    case 'CRITICAL_ANOMALY':
      return (
        <span
          aria-label="Risk tier: Critical"
          className={`inline-flex items-center font-bold rounded-full bg-red-100 text-red-900 border border-red-500 dark:bg-red-950 dark:text-red-200 dark:border-red-500 shrink-0 whitespace-nowrap ${sizeClasses}`}
        >
          {showIcon && <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
          <span>Critical</span>
        </span>
      );
    default:
      return null;
  }
};

interface StatusBadgeProps {
  status: ReviewAction;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const sizeClasses = size === 'sm' ? 'text-[10px] px-2 py-0.5 gap-1' : 'text-xs px-2.5 py-1 gap-1.5';

  switch (status) {
    case 'APPROVED':
      return (
        <span className={`inline-flex items-center font-bold rounded-full bg-emerald-100 text-emerald-900 border border-emerald-500 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-500 shrink-0 whitespace-nowrap ${sizeClasses}`}>
          <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>Approved</span>
        </span>
      );
    case 'REJECTED':
      return (
        <span className={`inline-flex items-center font-bold rounded-full bg-red-100 text-red-900 border border-red-500 dark:bg-red-950 dark:text-red-200 dark:border-red-500 shrink-0 whitespace-nowrap ${sizeClasses}`}>
          <XCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>Rejected</span>
        </span>
      );
    case 'ESCALATED':
      return (
        <span className={`inline-flex items-center font-bold rounded-full bg-orange-100 text-orange-950 border border-orange-500 dark:bg-orange-950 dark:text-orange-200 dark:border-orange-500 shrink-0 whitespace-nowrap ${sizeClasses}`}>
          <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>Escalated</span>
        </span>
      );
    case 'REQUEST_ADDITIONAL_EVIDENCE':
      return (
        <span className={`inline-flex items-center font-bold rounded-full bg-amber-100 text-amber-900 border border-amber-500 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-500 shrink-0 whitespace-nowrap ${sizeClasses}`}>
          <FileWarning className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>Action Required</span>
        </span>
      );
    default:
      return (
        <span className={`inline-flex items-center font-bold rounded-full bg-[var(--tx-bg)] text-[var(--tx-text)] border border-[var(--tx-border-strong)] shrink-0 whitespace-nowrap ${sizeClasses}`}>
          <Clock className="w-3 h-3 shrink-0 text-[var(--tx-cta)]" aria-hidden="true" />
          <span>Pending Review</span>
        </span>
      );
  }
};

interface ModuleStatusBadgeProps {
  status: 'Online' | 'Experimental' | 'Standby' | 'Offline' | 'Not configured' | 'Unavailable';
}

export const ModuleStatusBadge: React.FC<ModuleStatusBadgeProps> = ({ status }) => {
  switch (status) {
    case 'Online':
      return (
        <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--tx-cta)] mr-1.5" />
          Online
        </span>
      );
    case 'Experimental':
      return (
        <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--tx-surface)] text-[var(--tx-text)] border border-[var(--tx-border)]">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--tx-cta)] mr-1.5" />
          Experimental
        </span>
      );
    case 'Standby':
      return (
        <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--tx-bg)] text-[var(--tx-text)] border border-[var(--tx-border)]">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--tx-warning)] mr-1.5" />
          Standby
        </span>
      );
    case 'Not configured':
    case 'Unavailable':
      return (
        <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full tx-badge-warning">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--tx-warning-text)] mr-1.5" />
          UNAVAILABLE
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--tx-bg)] text-[var(--tx-muted)] border border-[var(--tx-border)]">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--tx-muted)] mr-1.5" />
          Offline
        </span>
      );
  }
};
