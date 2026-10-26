import React from 'react';
import { GlassCard } from '../ui/GlassCard';
import { Users, CheckCircle2, ShieldAlert, Clock, ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: number | string;
  subtitle: string;
  type: 'total' | 'verified' | 'flagged' | 'pending';
  trend?: {
    value: string;
    isPositive: boolean;
  };
  onClick?: () => void;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subtitle,
  type,
  trend,
  onClick
}) => {
  const config = {
    total: {
      icon: <Users className="w-5 h-5 text-[#21D4FD]" />,
      iconBg: 'bg-[#1687FF]/20 border border-[#1687FF]/40',
      valueColor: 'text-text-primary',
      accentGlow: 'hover:border-primary/50'
    },
    verified: {
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-400" />,
      iconBg: 'bg-emerald-500/20 border border-emerald-500/40',
      valueColor: 'text-emerald-400',
      accentGlow: 'hover:border-emerald-500/50'
    },
    flagged: {
      icon: <ShieldAlert className="w-5 h-5 text-rose-400" />,
      iconBg: 'bg-rose-500/20 border border-rose-500/40',
      valueColor: 'text-rose-400',
      accentGlow: 'hover:border-rose-500/50'
    },
    pending: {
      icon: <Clock className="w-5 h-5 text-amber-400" />,
      iconBg: 'bg-amber-500/20 border border-amber-500/40',
      valueColor: 'text-amber-400',
      accentGlow: 'hover:border-amber-500/50'
    }
  }[type];

  return (
    <GlassCard
      variant="interactive"
      onClick={onClick}
      className={`p-4 md:p-5 flex flex-col justify-between ${config.accentGlow}`}
    >
      <div className="flex items-start justify-between">
        <div>
          <span className="text-xs font-semibold text-text-secondary tracking-wide uppercase">
            {title}
          </span>
          <div className={`text-2xl md:text-3xl font-extrabold mt-1.5 ${config.valueColor} tracking-tight`}>
            {value}
          </div>
        </div>

        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${config.iconBg}`}>
          {config.icon}
        </div>
      </div>

      <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-glass-border/40 text-xs">
        <span className="text-text-secondary text-[11px] truncate">{subtitle}</span>

        {trend && (
          <span
            className={`flex items-center gap-0.5 text-[11px] font-semibold ${
              trend.isPositive ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {trend.isPositive ? (
              <ArrowUpRight className="w-3.5 h-3.5" />
            ) : (
              <ArrowDownRight className="w-3.5 h-3.5" />
            )}
            {trend.value}
          </span>
        )}
      </div>
    </GlassCard>
  );
};
