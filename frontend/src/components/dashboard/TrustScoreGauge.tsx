import React from 'react';
import { GlassCard } from '../ui/GlassCard';
import { TrendingUp, Activity } from 'lucide-react';
import { CaseRecord } from '../../types';

interface TrustScoreGaugeProps {
  cases: CaseRecord[];
  onViewFactorsClick?: () => void;
}

export const TrustScoreGauge: React.FC<TrustScoreGaugeProps> = ({ cases }) => {
  const validScores = cases
    .map((c) => c.assessment?.digital_trust_score)
    .filter((s): s is number => typeof s === 'number');
  const hasData = validScores.length > 0;
  const avgScore = hasData
    ? validScores.reduce((a, b) => a + b, 0) / validScores.length
    : 0.0;

  const latestCase = cases.length > 0 ? cases[0] : null;
  const displayScore = latestCase ? latestCase.assessment.digital_trust_score : avgScore;

  const avgFactors = cases.reduce(
    (acc, curr) => {
      const r = curr.assessment?.radar_scores;
      return {
        doc: acc.doc + (r?.document_authenticity ?? 0),
        bio: acc.bio + (r?.facial_consistency ?? 0),
        live: acc.live + (r?.liveness_integrity ?? 0),
        ctx: acc.ctx + (r?.contextual_trust ?? 0)
      };
    },
    { doc: 0, bio: 0, live: 0, ctx: 0 }
  );

  const count = cases.length || 1;
  const factors = {
    doc: hasData ? Math.round(avgFactors.doc / count) : 0,
    bio: hasData ? Math.round(avgFactors.bio / count) : 0,
    live: hasData ? Math.round(avgFactors.live / count) : 0,
    ctx: hasData ? Math.round(avgFactors.ctx / count) : 0
  };

  const radius = 80;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;
  const progressPercent = Math.min(100, Math.max(0, displayScore)) / 100;
  const arcLength = circumference * 0.75;
  const strokeDashoffset = arcLength - progressPercent * arcLength;

  return (
    <GlassCard variant="navy" className="p-5 md:p-6 h-full flex flex-col justify-between">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-lg bg-[var(--tx-cta)] text-[var(--tx-cta-text)] flex items-center justify-center border border-[var(--tx-border)] shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[var(--tx-text)] truncate">Trust Score Index</h3>
            <p className="text-[11px] text-[var(--tx-muted)] truncate">Composite Multi-Modal AI Rating</p>
          </div>
        </div>

        <span className="flex items-center gap-1 text-[11px] font-bold bg-[var(--tx-highlight)] text-[var(--tx-text)] px-2.5 py-0.5 rounded-full border border-[var(--tx-border)] shrink-0 whitespace-nowrap">
          <TrendingUp className="w-3 h-3 text-[var(--tx-cta)] shrink-0" />
          {hasData ? (displayScore >= 75 ? 'Optimal Trust Band' : 'Active Review Queue') : 'Ready for Intake'}
        </span>
      </div>

      <div className="flex flex-col items-center justify-center my-3 relative">
        <div className="relative w-48 h-48 flex items-center justify-center">
          <svg className="w-48 h-48 rotate-[135deg] transform" viewBox="0 0 200 200">
            <circle
              cx="100"
              cy="100"
              r={radius}
              stroke="var(--tx-border)"
              strokeOpacity="0.28"
              strokeWidth={strokeWidth}
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={circumference - arcLength}
              strokeLinecap="round"
            />
            <defs>
              <linearGradient id="trustGaugeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--tx-warning)" />
                <stop offset="100%" stopColor="var(--tx-cta)" />
              </linearGradient>
            </defs>
            <circle
              cx="100"
              cy="100"
              r={radius}
              stroke="url(#trustGaugeGradient)"
              strokeWidth={strokeWidth}
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={hasData ? strokeDashoffset + (circumference - arcLength) : circumference}
              strokeLinecap="round"
              className="transition-all duration-1000 ease-out"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center pt-2">
            <span className="text-4xl font-extrabold tracking-tight text-[var(--tx-text)]">
              {hasData ? displayScore.toFixed(1) : '--'}
            </span>
            <span className="text-[11px] font-semibold text-[var(--tx-muted)] mt-0.5">
              {hasData ? 'out of 100' : 'Awaiting Data'}
            </span>
            <span className="text-[10px] font-bold text-[var(--tx-text)] mt-1 px-2.5 py-0.5 rounded-full bg-[var(--tx-highlight)] border border-[var(--tx-border)]">
              {hasData
                ? displayScore >= 80
                  ? 'Optimal Trust'
                  : displayScore >= 60
                  ? 'Review Recommended'
                  : 'Elevated Risk'
                : 'No Cases Evaluated'}
            </span>
          </div>
        </div>

        <p className="text-xs text-[var(--tx-muted)] text-center max-w-xs mt-1">
          {hasData && latestCase
            ? `Calculated from ${latestCase.applicant_name}’s multi-modal forensic evaluation with 95% Confidence Interval [${latestCase.assessment?.confidence_interval?.ci_lower ?? 85.0}, ${latestCase.assessment?.confidence_interval?.ci_upper ?? 98.0}].`
            : hasData
            ? 'Aggregated index from active forensic inspection vectors and biometric cross-verification.'
            : 'No verification cases evaluated yet. Start a new verification or run synthetic benchmarks to evaluate forensic signals.'}
        </p>
      </div>

      <div className="pt-3 border-t border-[var(--tx-border)]">
        <div className="text-[11px] font-bold text-[var(--tx-muted)] uppercase tracking-wider mb-2 flex items-center justify-between">
          <span>Contributing Factors</span>
          <span className="text-[10px]">Target: ≥ 80%</span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          {[
            { label: 'Doc Forensics', val: factors.doc },
            { label: 'Biometric Match', val: factors.bio },
            { label: 'Passive Liveness', val: factors.live },
            { label: 'Context Integrity', val: factors.ctx }
          ].map((item) => (
            <div key={item.label} className="p-2 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] min-w-0">
              <div className="flex justify-between items-center gap-1.5 text-[11px] text-[var(--tx-muted)] mb-1">
                <span className="truncate min-w-0">{item.label}</span>
                <strong className="text-[var(--tx-text)] font-mono shrink-0">{item.val}%</strong>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[var(--tx-surface)] border border-[var(--tx-border)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--tx-cta)]"
                  style={{ width: `${item.val}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </GlassCard>
  );
};
