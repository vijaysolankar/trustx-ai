import React from 'react';
import { motion } from 'framer-motion';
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
      icon: <Users className="w-5 h-5" />,
      iconBg: 'bg-[var(--tx-bg)] text-[var(--tx-cta)] border border-[var(--tx-border)]',
      valueColor: 'text-[var(--tx-text)]'
    },
    verified: {
      icon: <CheckCircle2 className="w-5 h-5" />,
      iconBg: 'bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]',
      valueColor: 'text-[var(--tx-text)]'
    },
    flagged: {
      icon: <ShieldAlert className="w-5 h-5" />,
      iconBg: 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)]',
      valueColor: 'text-[var(--tx-cta)]'
    },
    pending: {
      icon: <Clock className="w-5 h-5" />,
      iconBg: 'bg-[var(--tx-warning)] text-[var(--tx-warning-text)] border border-[var(--tx-border)]',
      valueColor: 'text-[var(--tx-text)]'
    }
  }[type];

  return (
    <motion.div
      whileHover={{ y: -2, scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      className="h-full"
    >
      <GlassCard
        variant="interactive"
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        aria-label={onClick ? `${title}: ${value}. ${subtitle}` : undefined}
        onKeyDown={
          onClick
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onClick();
                }
              }
            : undefined
        }
        className="p-4 md:p-5 h-full flex flex-col justify-between"
      >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <span className="text-xs font-bold text-[var(--tx-muted)] tracking-wide uppercase block truncate">
            {title}
          </span>
          <div className={`text-2xl md:text-3xl font-extrabold mt-1.5 ${config.valueColor} tracking-tight truncate`}>
            {value}
          </div>
        </div>

        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${config.iconBg}`}>
          {config.icon}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-[var(--tx-border)] text-xs">
        <span className="text-[var(--tx-muted)] text-[11px] min-w-0 truncate">{subtitle}</span>

        {trend && (
          <span
            className={`flex items-center gap-0.5 text-[11px] font-bold shrink-0 whitespace-nowrap ${
              trend.isPositive ? 'text-[var(--tx-text)]' : 'text-[var(--tx-cta)]'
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
    </motion.div>
  );
};
