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
        return <ShieldAlert className="w-4 h-4 text-rose-400" />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-amber-400" />;
      case 'success':
        return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
      default:
        return <FileCheck className="w-4 h-4 text-[#21D4FD]" />;
    }
  };

  const getAlertStyle = (type: AlertItem['type']) => {
    switch (type) {
      case 'critical':
        return 'border-rose-500/30 bg-rose-500/5 hover:border-rose-500/60';
      case 'warning':
        return 'border-amber-500/30 bg-amber-500/5 hover:border-amber-500/60';
      case 'success':
        return 'border-emerald-500/30 bg-emerald-500/5 hover:border-emerald-500/60';
      default:
        return 'border-[#21D4FD]/30 bg-[#21D4FD]/5 hover:border-[#21D4FD]/60';
    }
  };

  return (
    <GlassCard className="p-5 md:p-6 flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-rose-500/15 flex items-center justify-center border border-rose-500/30">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-text-primary">Recent Security Alerts</h3>
            <p className="text-[11px] text-text-secondary">Real-time fraud heuristics & ledger events</p>
          </div>
        </div>

        {onViewAllAlerts && (
          <button
            onClick={onViewAllAlerts}
            className="text-xs font-semibold text-[#21D4FD] hover:underline flex items-center gap-1"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Alerts List */}
      <div className="space-y-2.5">
        {alerts.slice(0, 4).map((alert, idx) => (
          <motion.div
            key={alert.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: idx * 0.05 }}
            onClick={() => onAlertClick && onAlertClick(alert)}
            className={`group p-3 rounded-xl border transition-all duration-200 cursor-pointer flex items-start gap-3 hover:-translate-y-0.5 hover:shadow-lg ${getAlertStyle(
              alert.type
            )}`}
          >
            <div className="p-1.5 rounded-lg bg-[#06101F]/70 border border-glass-border shrink-0 mt-0.5 group-hover:scale-110 transition-transform">
              {getAlertIcon(alert.type)}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-text-primary truncate group-hover:text-white transition-colors">
                  {alert.title}
                </h4>
                <span className="text-[10px] text-text-secondary shrink-0 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-slate-500" />
                  {alert.timestamp}
                </span>
              </div>
              <p className="text-[11px] text-text-secondary mt-0.5 line-clamp-1">
                {alert.message}
              </p>
              {alert.caseId && (
                <div className="mt-1 flex items-center gap-1 text-[10px] text-[#21D4FD] font-mono group-hover:underline">
                  <span>Inspect {alert.caseId}</span>
                  <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                </div>
              )}
            </div>
          </motion.div>
        ))}

        {alerts.length === 0 && (
          <div className="py-8 text-center text-xs text-text-secondary">
            <CheckCircle2 className="w-6 h-6 text-emerald-400 mx-auto mb-2 opacity-60" />
            No active threat alerts in current monitoring cycle.
          </div>
        )}
      </div>
    </GlassCard>
  );
};
