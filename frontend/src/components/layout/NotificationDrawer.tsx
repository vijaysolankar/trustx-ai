import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  X,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowRight,
  Trash2,
  CheckCheck,
  Search,
  Filter,
  Sparkles,
  Inbox
} from 'lucide-react';
import { AlertItem } from '../../types';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  alerts: AlertItem[];
  onClearAlerts?: () => void;
  onSelectAlert?: (alert: AlertItem) => void;
  onDismissAlert?: (alertId: string) => void;
  onMarkAllAsRead?: () => void;
}

type FilterCategory = 'all' | 'critical' | 'warning' | 'success' | 'info';

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  alerts,
  onClearAlerts,
  onSelectAlert,
  onDismissAlert,
  onMarkAllAsRead
}) => {
  const [activeFilter, setActiveFilter] = useState<FilterCategory>('all');
  const [filterQuery, setFilterQuery] = useState('');

  const filteredAlerts = useMemo(() => {
    return alerts.filter((item) => {
      const matchesCategory =
        activeFilter === 'all' ? true : item.type === activeFilter;
      const matchesQuery = filterQuery.trim()
        ? item.title.toLowerCase().includes(filterQuery.toLowerCase()) ||
          item.message.toLowerCase().includes(filterQuery.toLowerCase()) ||
          (item.caseId && item.caseId.toLowerCase().includes(filterQuery.toLowerCase()))
        : true;
      return matchesCategory && matchesQuery;
    });
  }, [alerts, activeFilter, filterQuery]);

  const unreadCount = useMemo(() => {
    return alerts.filter((a) => !a.read).length;
  }, [alerts]);

  const criticalCount = useMemo(() => {
    return alerts.filter((a) => a.type === 'critical').length;
  }, [alerts]);

  const warningCount = useMemo(() => {
    return alerts.filter((a) => a.type === 'warning').length;
  }, [alerts]);

  const getIcon = (type: AlertItem['type']) => {
    switch (type) {
      case 'critical':
        return <ShieldAlert className="w-4 h-4 text-rose-400" />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-amber-400" />;
      case 'success':
        return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
      default:
        return <Bell className="w-4 h-4 text-[#21D4FD]" />;
    }
  };

  const getBorderAndBg = (type: AlertItem['type'], isUnread: boolean) => {
    switch (type) {
      case 'critical':
        return isUnread
          ? 'bg-rose-950/40 border-rose-500/50 hover:border-rose-400 shadow-[0_0_20px_rgba(255,85,118,0.15)]'
          : 'bg-[#06101F]/70 border-rose-500/20 hover:border-rose-500/40';
      case 'warning':
        return isUnread
          ? 'bg-amber-950/30 border-amber-500/50 hover:border-amber-400 shadow-[0_0_20px_rgba(255,181,71,0.12)]'
          : 'bg-[#06101F]/70 border-amber-500/20 hover:border-amber-500/40';
      case 'success':
        return isUnread
          ? 'bg-emerald-950/30 border-emerald-500/50 hover:border-emerald-400 shadow-[0_0_20px_rgba(24,214,160,0.12)]'
          : 'bg-[#06101F]/70 border-emerald-500/20 hover:border-emerald-500/40';
      default:
        return isUnread
          ? 'bg-[#0b1f3a]/50 border-[#21D4FD]/50 hover:border-[#21D4FD]'
          : 'bg-[#06101F]/70 border-glass-border hover:border-[#21D4FD]/40';
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop with Smooth Fade */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md"
          />

          {/* Slide-out Drawer Panel with Spring Physics */}
          <motion.div
            initial={{ x: '100%', opacity: 0.8 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.8 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320, mass: 0.9 }}
            className="fixed inset-y-0 right-0 z-50 w-full sm:w-[420px] max-w-[100vw] bg-[#071326]/95 backdrop-blur-2xl border-l border-glass-border flex flex-col justify-between shadow-[0_0_50px_rgba(0,0,0,0.8)]"
          >
            {/* Top Container */}
            <div className="flex-1 flex flex-col min-h-0">
              {/* Header */}
              <div className="p-4 sm:p-5 border-b border-glass-border shrink-0 bg-[#06101F]/80">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#1687FF] to-[#21D4FD] p-0.5 shadow-[0_0_15px_rgba(33,212,253,0.3)]">
                        <div className="w-full h-full rounded-[10px] bg-[#06101F] flex items-center justify-center text-[#21D4FD]">
                          <Bell className="w-4 h-4" />
                        </div>
                      </div>
                      {unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center px-1 rounded-full bg-rose-500 text-[10px] font-bold text-white shadow-md">
                          {unreadCount}
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        Security Alerts & Events
                        {alerts.length > 0 && (
                          <span className="text-[10px] font-semibold text-slate-400 font-mono">
                            ({alerts.length})
                          </span>
                        )}
                      </h3>
                      <p className="text-[10px] text-text-secondary">
                        Real-time forensic telemetry & multi-modal threat log
                      </p>
                    </div>
                  </div>

                  {/* Actions (Mark read, Clear all, Close) */}
                  <div className="flex items-center gap-1.5">
                    {onMarkAllAsRead && unreadCount > 0 && (
                      <button
                        onClick={onMarkAllAsRead}
                        className="p-1.5 rounded-lg text-text-secondary hover:text-[#21D4FD] glass-card transition-colors"
                        title="Mark all as read"
                      >
                        <CheckCheck className="w-4 h-4" />
                      </button>
                    )}

                    {onClearAlerts && alerts.length > 0 && (
                      <button
                        onClick={onClearAlerts}
                        className="p-1.5 rounded-lg text-text-secondary hover:text-rose-400 glass-card transition-colors"
                        title="Clear all alerts"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      onClick={onClose}
                      className="p-1.5 rounded-lg text-text-secondary hover:text-white glass-card transition-colors"
                      aria-label="Close alerts drawer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Search Bar inside Drawer */}
                <div className="mt-3 relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={filterQuery}
                    onChange={(e) => setFilterQuery(e.target.value)}
                    placeholder="Filter by keyword, applicant, case ID..."
                    className="w-full pl-9 pr-7 py-1.5 text-xs rounded-xl bg-black/40 border border-glass-border focus:border-[#21D4FD]/60 text-white placeholder:text-slate-500 focus:outline-none transition-all"
                  />
                  {filterQuery && (
                    <button
                      onClick={() => setFilterQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Filter Pills */}
                <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] font-semibold no-scrollbar">
                  {[
                    { id: 'all', label: 'All', count: alerts.length },
                    { id: 'critical', label: 'Critical', count: criticalCount, color: 'text-rose-400' },
                    { id: 'warning', label: 'Warnings', count: warningCount, color: 'text-amber-400' },
                    { id: 'success', label: 'Certified', color: 'text-emerald-400' },
                    { id: 'info', label: 'System', color: 'text-[#21D4FD]' }
                  ].map((tab) => {
                    const isActive = activeFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setActiveFilter(tab.id as FilterCategory)}
                        className={`px-2.5 py-1 rounded-lg transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
                          isActive
                            ? 'bg-[#1687FF] text-white shadow-[0_0_12px_rgba(22,135,255,0.4)]'
                            : 'bg-black/30 text-slate-400 hover:text-white hover:bg-black/50 border border-white/5'
                        }`}
                      >
                        <span className={isActive ? 'text-white' : tab.color}>{tab.label}</span>
                        {tab.count !== undefined && tab.count > 0 && (
                          <span
                            className={`text-[9px] px-1 py-0.2 rounded-full font-bold ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-white/10 text-slate-300'
                            }`}
                          >
                            {tab.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Scrollable Alerts List */}
              <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-2.5">
                {filteredAlerts.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="py-16 text-center text-xs text-text-secondary flex flex-col items-center justify-center"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-white/5 border border-glass-border flex items-center justify-center mb-3 text-slate-400">
                      <Inbox className="w-6 h-6 opacity-60" />
                    </div>
                    <p className="font-bold text-text-primary text-sm">
                      {filterQuery ? 'No matching alerts' : 'No security alerts in queue'}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1 max-w-[240px]">
                      {filterQuery
                        ? `Try searching with a different term.`
                        : `Forensic engine continuous telemetry is operating with zero unresolved flags.`}
                    </p>
                  </motion.div>
                ) : (
                  filteredAlerts.map((alert, idx) => {
                    const isUnread = !alert.read;

                    return (
                      <motion.div
                        key={alert.id}
                        layout
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, x: 20 }}
                        transition={{ duration: 0.2, delay: Math.min(idx * 0.03, 0.2) }}
                        onClick={() => {
                          if (onSelectAlert) onSelectAlert(alert);
                        }}
                        className={`group relative p-3.5 rounded-2xl border transition-all cursor-pointer ${getBorderAndBg(
                          alert.type,
                          isUnread
                        )}`}
                      >
                        {/* Unread Glow Dot */}
                        {isUnread && (
                          <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-[#21D4FD] shadow-[0_0_8px_#21D4FD]" />
                        )}

                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div className="p-1.5 rounded-xl bg-black/40 border border-white/10 shrink-0">
                              {getIcon(alert.type)}
                            </div>
                            <span className="text-xs font-bold text-white tracking-tight">
                              {alert.title}
                            </span>
                          </div>

                          <span className="text-[10px] text-slate-400 flex items-center gap-1 shrink-0 font-mono">
                            <Clock className="w-3 h-3 text-slate-500" />
                            {alert.timestamp}
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-300 mt-2 leading-relaxed pl-8">
                          {alert.message}
                        </p>

                        {/* Footer row: Case ID link & Individual Dismiss */}
                        <div className="mt-2.5 pl-8 flex items-center justify-between text-[11px]">
                          {alert.caseId ? (
                            <span className="inline-flex items-center gap-1 text-[#21D4FD] font-mono group-hover:underline">
                              <span>Inspect {alert.caseId}</span>
                              <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-500 font-mono">System Audit Log</span>
                          )}

                          {onDismissAlert && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onDismissAlert(alert.id);
                              }}
                              className="text-slate-500 hover:text-rose-400 p-1 rounded-md hover:bg-white/5 transition-colors opacity-0 group-hover:opacity-100"
                              title="Dismiss this alert"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Bottom Footer Info */}
            <div className="p-3 border-t border-glass-border bg-[#06101F]/90 flex items-center justify-between text-[10px] text-slate-500 font-mono">
              <span>TrustX Enclave v2.4</span>
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live Heuristics Active
              </span>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
