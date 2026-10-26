import React from 'react';
import { RiskTier, ReviewAction } from '../../types';
import { ShieldCheck, ShieldAlert, AlertTriangle, Clock, CheckCircle2, XCircle, ArrowUpRight } from 'lucide-react';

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
        <span className={`inline-flex items-center font-semibold rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 ${sizeClasses}`}>
          {showIcon && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
          Low Risk (Fast Track)
        </span>
      );
    case 'MODERATE_RISK_REVIEW':
      return (
        <span className={`inline-flex items-center font-semibold rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 ${sizeClasses}`}>
          {showIcon && <Clock className="w-3.5 h-3.5 text-cyan-300" />}
          Moderate Risk (Review)
        </span>
      );
    case 'HIGH_RISK_FLAG':
      return (
        <span className={`inline-flex items-center font-semibold rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 ${sizeClasses}`}>
          {showIcon && <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />}
          High Risk (Flag)
        </span>
      );
    case 'CRITICAL_ANOMALY':
      return (
        <span className={`inline-flex items-center font-semibold rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 ${sizeClasses}`}>
          {showIcon && <ShieldAlert className="w-3.5 h-3.5 text-rose-300" />}
          Critical Anomaly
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
  const sizeClasses = size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-1';

  switch (status) {
    case 'APPROVED':
      return (
        <span className={`inline-flex items-center font-medium rounded-full bg-emerald-950/70 text-emerald-300 border border-emerald-500/30 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mr-1.5 animate-pulse" />
          Approved
        </span>
      );
    case 'REJECTED':
      return (
        <span className={`inline-flex items-center font-medium rounded-full bg-rose-950/70 text-rose-300 border border-rose-500/30 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-rose-400 mr-1.5" />
          Rejected
        </span>
      );
    case 'ESCALATED':
      return (
        <span className={`inline-flex items-center font-medium rounded-full bg-amber-950/70 text-amber-300 border border-amber-500/30 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mr-1.5" />
          Escalated
        </span>
      );
    case 'REQUEST_ADDITIONAL_EVIDENCE':
      return (
        <span className={`inline-flex items-center font-medium rounded-full bg-purple-950/70 text-purple-300 border border-purple-500/30 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-purple-400 mr-1.5" />
          Evidence Req.
        </span>
      );
    default:
      return (
        <span className={`inline-flex items-center font-medium rounded-full bg-slate-800/80 text-slate-300 border border-slate-700 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mr-1.5 animate-ping" />
          Pending Review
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
        <span className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mr-1.5 shadow-[0_0_8px_#18D6A0]" />
          Online
        </span>
      );
    case 'Experimental':
      return (
        <span className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-purple-400 mr-1.5 shadow-[0_0_8px_#7965FF]" />
          Experimental
        </span>
      );
    case 'Standby':
      return (
        <span className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 mr-1.5" />
          Standby
        </span>
      );
    case 'Not configured':
    case 'Unavailable':
      return (
        <span className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mr-1.5" />
          Not configured
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-700/30 text-slate-400 border border-slate-700/50">
          <span className="w-1.5 h-1.5 rounded-full bg-slate-500 mr-1.5" />
          Offline
        </span>
      );
  }
};
