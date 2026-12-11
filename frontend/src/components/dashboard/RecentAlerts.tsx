import React from 'react';
import { motion } from 'framer-motion';
import { GlassCard } from '../ui/GlassCard';
import {
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  FileCheck,
  Clock,
  ArrowRight
} from 'lucide-react';
import { AlertItem } from '../../types';

interface RecentAlertsProps {
  alerts: AlertItem[];
  onAlertClick?: (alert: AlertItem) => void;
  onViewAllAlerts?: () => void;
}

export const RecentAlerts: React.FC<RecentAlertsProps> = ({
  alerts,
  onAlertClick,
  onViewAllAlerts
}) => {
  const getAlertIcon = (type: AlertItem['type']) => {
    switch (type) {
      case 'critical':
        return <ShieldAlert className="w-4 h-4 text-[var(--tx-cta)]" />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-[var(--tx-cta)]" />;
      case 'success':
        return <CheckCircle2 className="w-4 h-4 text-[var(--tx-text)]" />;
      default:
        return <FileCheck className="w-4 h-4 text-[var(--tx-cta)]" />;
    }
  };

  return (
    <GlassCard className="p-5 md:p-6 flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-lg bg-[var(--tx-cta)] text-[var(--tx-cta-text)] flex items-center justify-center border border-[var(--tx-border)] shrink-0">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[var(--tx-text)] truncate">Recent Security Alerts</h3>
            <p className="text-[11px] text-[var(--tx-muted)] truncate">Real-time fraud heuristics &amp; ledger events</p>
          </div>
        </div>

        {onViewAllAlerts && (
          <button
            type="button"
            onClick={onViewAllAlerts}
            className="text-xs font-bold text-[var(--tx-cta)] hover:underline flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        )}
      </div>

      <div className="space-y-2.5">
        {alerts.slice(0, 4).map((alert, idx) => (
          <motion.div
            key={alert.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: idx * 0.05 }}
            onClick={() => onAlertClick && onAlertClick(alert)}
            className="group p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] hover:bg-[var(--tx-highlight)] transition-all duration-200 cursor-pointer flex items-start gap-3"
          >
            <div className="p-1.5 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)] shrink-0 mt-0.5">
              {getAlertIcon(alert.type)}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-[var(--tx-text)] truncate">
                  {alert.title}
                </h4>
                <span className="text-[10px] text-[var(--tx-muted)] shrink-0 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {alert.timestamp}
                </span>
              </div>
              <p className="text-[11px] text-[var(--tx-muted)] mt-0.5 line-clamp-1">
                {alert.message}
              </p>
              {alert.caseId && (
                <div className="mt-1 flex items-center gap-1 text-[10px] text-[var(--tx-cta)] font-mono font-bold group-hover:underline">
                  <span>Inspect {alert.caseId}</span>
                  <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                </div>
              )}
            </div>
          </motion.div>
        ))}

        {alerts.length === 0 && (
          <div className="py-8 text-center text-xs text-[var(--tx-muted)]">
            <CheckCircle2 className="w-6 h-6 text-[var(--tx-cta)] mx-auto mb-2 opacity-60" />
            No active threat alerts in current monitoring cycle.
          </div>
        )}
      </div>
    </GlassCard>
  );
};
