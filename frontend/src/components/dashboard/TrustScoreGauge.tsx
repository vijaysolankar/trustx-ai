import React from 'react';
import { GlassCard } from '../ui/GlassCard';
import { ShieldCheck, TrendingUp, Info, Activity } from 'lucide-react';
import { CaseRecord } from '../../types';

interface TrustScoreGaugeProps {
  cases: CaseRecord[];
  onViewFactorsClick?: () => void;
}

export const TrustScoreGauge: React.FC<TrustScoreGaugeProps> = ({
  cases,
  onViewFactorsClick
}) => {
  // Compute aggregate or latest trust score strictly from authentic cases
  const validScores = cases
    .map((c) => c.assessment?.digital_trust_score)
    .filter((s): s is number => typeof s === 'number');
  const hasData = validScores.length > 0;
  const avgScore = hasData
    ? validScores.reduce((a, b) => a + b, 0) / validScores.length
    : 0.0;

  const latestCase = cases.length > 0 ? cases[0] : null;
  const displayScore = latestCase ? latestCase.assessment.digital_trust_score : avgScore;
  
  // Calculate average radar factors across cases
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

  // SVG Gauge calculations
  const radius = 80;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;
  // Semicircular or 240 degree gauge
  const progressPercent = Math.min(100, Math.max(0, displayScore)) / 100;
  const arcLength = circumference * 0.75;
  const strokeDashoffset = arcLength - progressPercent * arcLength;

  const getScoreColor = (score: number) => {
    if (score >= 80) return '#18D6A0'; // Success emerald
    if (score >= 60) return '#21D4FD'; // Cyan
    if (score >= 40) return '#FFB547'; // Warning amber
    return '#FF5576'; // Danger rose
  };

  const scoreColor = getScoreColor(displayScore);

  return (
    <GlassCard variant="glow-blue" className="p-5 md:p-6 flex flex-col justify-between">
      {/* Card Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center text-primary border border-primary/30">
            <Activity className="w-4 h-4 text-[#21D4FD]" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-text-primary">Trust Score Index</h3>
            <p className="text-[11px] text-text-secondary">Composite Multi-Modal AI Rating</p>
          </div>
        </div>

        <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
          <TrendingUp className="w-3 h-3" />
          {hasData ? (displayScore >= 75 ? 'Optimal Trust Band' : 'Active Review Queue') : 'Ready for Intake'}
        </span>
      </div>

      {/* Semicircular Dial Gauge */}
      <div className="flex flex-col items-center justify-center my-4 relative">
        <div className="relative w-48 h-36 flex items-center justify-center">
          <svg className="w-48 h-48 -rotate-90 transform overflow-visible" viewBox="0 0 200 200">
            {/* Background Track */}
            <circle
              cx="100"
              cy="100"
              r={radius}
              stroke="rgba(20, 48, 82, 0.6)"
              strokeWidth={strokeWidth}
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={circumference - arcLength}
              strokeLinecap="round"
            />
            {/* Dynamic Progress Gradient Track */}
            <defs>
              <linearGradient id="trustGaugeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1687FF" />
                <stop offset="60%" stopColor="#21D4FD" />
                <stop offset="100%" stopColor="#18D6A0" />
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

          {/* Centered Score Label */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pt-4">
            <span
              className="text-4xl font-extrabold tracking-tight drop-shadow-md"
              style={{ color: hasData ? scoreColor : '#627D98' }}
            >
              {hasData ? displayScore.toFixed(1) : '--'}
            </span>
            <span className="text-[11px] font-medium text-text-secondary mt-0.5">
              {hasData ? 'out of 100' : 'Awaiting Data'}
            </span>
            <span className="text-[10px] font-semibold text-[#21D4FD] mt-1 px-2 py-0.5 rounded-full bg-cyan/10 border border-cyan/20">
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

        <p className="text-xs text-text-secondary text-center max-w-xs mt-1">
          {hasData && latestCase
            ? `Calculated from ${latestCase.applicant_name}’s multi-modal forensic evaluation with 95% Confidence Interval [${latestCase.assessment?.confidence_interval?.ci_lower ?? 85.0}, ${latestCase.assessment?.confidence_interval?.ci_upper ?? 98.0}].`
            : hasData
            ? 'Aggregated index from active forensic inspection vectors and biometric cross-verification.'
            : 'No verification cases evaluated yet. Start a new verification or run synthetic benchmarks to evaluate forensic signals.'}
        </p>
      </div>

      {/* Contributing Factors Breakdown */}
      <div className="pt-3 border-t border-glass-border">
        <div className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-2 flex items-center justify-between">
          <span>Contributing Factors</span>
          <span className="text-[10px] text-text-secondary/60">Target: ≥ 80%</span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded-xl bg-[#06101F]/60 border border-glass-border">
            <div className="flex justify-between items-center text-[11px] text-text-secondary mb-1">
              <span>Doc Forensics</span>
              <strong className="text-text-primary">{factors.doc}%</strong>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-[#21D4FD]"
                style={{ width: `${factors.doc}%` }}
              />
            </div>
          </div>

          <div className="p-2 rounded-xl bg-[#06101F]/60 border border-glass-border">
            <div className="flex justify-between items-center text-[11px] text-text-secondary mb-1">
              <span>Biometric Match</span>
              <strong className="text-text-primary">{factors.bio}%</strong>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-purple-400"
                style={{ width: `${factors.bio}%` }}
              />
            </div>
          </div>

          <div className="p-2 rounded-xl bg-[#06101F]/60 border border-glass-border">
            <div className="flex justify-between items-center text-[11px] text-text-secondary mb-1">
              <span>Passive Liveness</span>
              <strong className="text-text-primary">{factors.live}%</strong>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-[#21D4FD]"
                style={{ width: `${factors.live}%` }}
              />
            </div>
          </div>

          <div className="p-2 rounded-xl bg-[#06101F]/60 border border-glass-border">
            <div className="flex justify-between items-center text-[11px] text-text-secondary mb-1">
              <span>Context Integrity</span>
              <strong className="text-text-primary">{factors.ctx}%</strong>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan to-emerald-400"
                style={{ width: `${factors.ctx}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </GlassCard>
  );
};
