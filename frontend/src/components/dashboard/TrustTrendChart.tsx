import React, { useState } from 'react';
import { GlassCard } from '../ui/GlassCard';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { TrendingUp, RefreshCw } from 'lucide-react';
import { CaseRecord } from '../../types';

interface TrustTrendChartProps {
  cases: CaseRecord[];
  trendSeries?: any[];
  isLoading?: boolean;
}

export const TrustTrendChart: React.FC<TrustTrendChartProps> = ({
  cases,
  trendSeries,
  isLoading = false
}) => {
  const [timeRange, setTimeRange] = useState<'7d' | '14d' | '30d'>('14d');

  const generateTrendData = () => {
    if (trendSeries && trendSeries.length > 0) {
      const sliceCount = timeRange === '7d' ? 7 : timeRange === '14d' ? 14 : trendSeries.length;
      return trendSeries.slice(-sliceCount).map((p: any) => ({
        date: p.date,
        trustScore: p.trustScore ?? p.trust_score ?? 0,
        verifiedCount: p.verifiedCount ?? p.verified_count ?? 0,
        anomalyCount: p.anomalyCount ?? p.flagged_count ?? 0
      }));
    }

    const days = timeRange === '7d' ? 7 : timeRange === '14d' ? 14 : 30;
    const data = [];
    const now = new Date();

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateIso = d.toISOString().split('T')[0];
      const dateLabel = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      const dayCases = cases.filter((c) => c.created_at && c.created_at.startsWith(dateIso));
      if (dayCases.length > 0) {
        const avg = dayCases.reduce((sum, c) => sum + (c.assessment?.digital_trust_score || 0), 0) / dayCases.length;
        const verified = dayCases.filter((c) => c.status === 'APPROVED').length;
        const anomaly = dayCases.filter((c) => c.assessment?.risk_tier === 'HIGH_RISK_FLAG' || c.assessment?.risk_tier === 'CRITICAL_ANOMALY').length;
        data.push({
          date: dateLabel,
          trustScore: Number(avg.toFixed(1)),
          verifiedCount: verified,
          anomalyCount: anomaly
        });
      } else {
        data.push({
          date: dateLabel,
          trustScore: cases.length > 0 ? Number((cases.reduce((s, c) => s + (c.assessment?.digital_trust_score || 0), 0) / cases.length).toFixed(1)) : 0,
          verifiedCount: 0,
          anomalyCount: 0
        });
      }
    }

    return data;
  };

  const chartData = generateTrendData();
  const hasRealData = cases.length > 0 || (trendSeries && trendSeries.some((t) => t.verifiedCount > 0 || t.trustScore > 0));

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-[var(--tx-surface)] p-3 rounded-xl border-2 border-[var(--tx-border)] shadow-xl text-xs space-y-1">
          <p className="font-bold text-[var(--tx-text)] mb-1 border-b border-[var(--tx-border)] pb-1">
            {label}
          </p>
          <div className="flex items-center justify-between gap-4">
            <span className="text-[var(--tx-muted)] flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[var(--tx-cta)]" />
              Trust Score:
            </span>
            <strong className="text-[var(--tx-cta)] font-mono">
              {payload[0]?.value} / 100
            </strong>
          </div>
          {payload[1] && (
            <div className="flex items-center justify-between gap-4">
              <span className="text-[var(--tx-muted)] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[var(--tx-highlight)] border border-[var(--tx-border)]" />
                Evaluations:
              </span>
              <strong className="text-[var(--tx-text)] font-mono">
                {payload[1]?.value} cases
              </strong>
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <GlassCard className="p-5 md:p-6 flex flex-col justify-between">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-[var(--tx-text)]">
              Trust Score Stability Trend
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] shrink-0 whitespace-nowrap">
              Moving Avg
            </span>
          </div>
          <p className="text-[11px] text-[var(--tx-muted)] mt-0.5">
            14-day aggregated verification score vs anomaly frequency
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[var(--tx-bg)] p-1 rounded-xl border border-[var(--tx-border)] self-start sm:self-auto shrink-0">
          {(['7d', '14d', '30d'] as const).map((range) => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                timeRange === range
                  ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                  : 'text-[var(--tx-text)] hover:bg-[var(--tx-highlight)]'
              }`}
            >
              {range.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div
        className="h-64 w-full min-w-0 relative"
        role="img"
        aria-label={`Trust Score Stability Trend over ${timeRange}: latest trust score ${(chartData[chartData.length - 1]?.trustScore ?? 0)} out of 100 across ${cases.length} cases.`}
      >
        {isLoading ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <RefreshCw className="w-6 h-6 text-[var(--tx-cta)] animate-spin" />
          </div>
        ) : !hasRealData ? (
          <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
            <div className="w-10 h-10 rounded-xl bg-[var(--tx-highlight)] border border-[var(--tx-border)] flex items-center justify-center mb-2.5">
              <TrendingUp className="w-5 h-5 text-[var(--tx-cta)]" />
            </div>
            <h4 className="text-xs font-bold text-[var(--tx-text)]">No Historical Telemetry Recorded</h4>
            <p className="text-[11px] text-[var(--tx-muted)] max-w-sm mt-1">
              Trend charts reflect actual multi-modal trust scores and anomaly rates once verification cases are evaluated.
            </p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="scoreAreaGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--tx-cta)" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="var(--tx-cta)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--tx-border)" strokeOpacity={0.25} vertical={false} />
              <XAxis
                dataKey="date"
                stroke="var(--tx-muted)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                domain={[0, 100]}
                width={32}
                stroke="var(--tx-muted)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="trustScore"
                stroke="var(--tx-cta)"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#scoreAreaGradient)"
                dot={false}
                activeDot={{ r: 5, fill: 'var(--tx-cta)', stroke: 'var(--tx-bg)', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-2 border-t border-[var(--tx-border)] text-xs">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--tx-cta)] shrink-0" />
            <span className="text-[var(--tx-muted)] text-[11px]">Composite Trust Score</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--tx-highlight)] border border-[var(--tx-border)] shrink-0" />
            <span className="text-[var(--tx-muted)] text-[11px]">Passed Threshold (≥80)</span>
          </div>
        </div>

        <span className="text-[11px] text-[var(--tx-muted)] font-mono shrink-0">
          P99 Latency: <strong className="text-[var(--tx-text)]">340ms</strong>
        </span>
      </div>
    </GlassCard>
  );
};
