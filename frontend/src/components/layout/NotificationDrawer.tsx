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
      const matchesCategory = activeFilter === 'all' ? true : item.type === activeFilter;
      const matchesQuery = filterQuery.trim()
        ? item.title.toLowerCase().includes(filterQuery.toLowerCase()) ||
          item.message.toLowerCase().includes(filterQuery.toLowerCase()) ||
          (item.caseId && item.caseId.toLowerCase().includes(filterQuery.toLowerCase()))
        : true;
      return matchesCategory && matchesQuery;
    });
  }, [alerts, activeFilter, filterQuery]);

  const unreadCount = useMemo(() => alerts.filter((a) => !a.read).length, [alerts]);
  const criticalCount = useMemo(() => alerts.filter((a) => a.type === 'critical').length, [alerts]);
  const warningCount = useMemo(() => alerts.filter((a) => a.type === 'warning').length, [alerts]);

  const getIcon = (type: AlertItem['type']) => {
    switch (type) {
      case 'critical':
        return <ShieldAlert className="w-4 h-4 text-[var(--tx-cta)]" />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-[var(--tx-cta)]" />;
      case 'success':
        return <CheckCircle2 className="w-4 h-4 text-[var(--tx-text)]" />;
      default:
        return <Bell className="w-4 h-4 text-[var(--tx-cta)]" />;
    }
  };

  const getCardStyle = (type: AlertItem['type'], isUnread: boolean) => {
    if (type === 'critical') {
      return isUnread
        ? 'bg-[var(--tx-bg)] border-2 border-[var(--tx-cta)] hover:bg-[var(--tx-highlight)]'
        : 'bg-[var(--tx-bg)] border border-[var(--tx-border)] hover:bg-[var(--tx-highlight)]';
    }
    if (type === 'warning') {
      return 'bg-[var(--tx-bg)] border border-[var(--tx-warning)] hover:bg-[var(--tx-highlight)]';
    }
    return 'bg-[var(--tx-bg)] border border-[var(--tx-border)] hover:bg-[var(--tx-highlight)]';
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-md"
          />

          <motion.div
            initial={{ x: '100%', opacity: 0.8 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.8 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320, mass: 0.9 }}
            role="dialog"
            aria-modal="true"
            aria-label="Security alerts and notifications"
            className="fixed inset-y-0 right-0 z-50 w-full sm:w-[420px] max-w-[100vw] glass-panel border-l border-[var(--glass-border)] flex flex-col justify-between shadow-2xl"
          >
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-4 sm:px-5 pb-4 pt-[max(env(safe-area-inset-top,0px),1rem)] border-b border-[var(--tx-border)] shrink-0 bg-transparent">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="relative shrink-0">
                      <div className="w-9 h-9 rounded-xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)] flex items-center justify-center">
                        <Bell className="w-4 h-4" />
                      </div>
                      {unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center px-1 rounded-full bg-[var(--tx-warning)] text-[var(--tx-warning-text)] border border-[var(--tx-border)] text-[10px] font-bold">
                          {unreadCount}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-[var(--tx-text)] flex items-center gap-2 flex-wrap">
                        <span className="truncate">Security Alerts &amp; Events</span>
                        {alerts.length > 0 && (
                          <span className="text-[10px] font-semibold text-[var(--tx-muted)] font-mono shrink-0">
                            ({alerts.length})
                          </span>
                        )}
                      </h3>
                      <p className="text-[10px] text-[var(--tx-muted)] truncate">
                        Real-time forensic telemetry &amp; multi-modal threat log
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {onMarkAllAsRead && unreadCount > 0 && (
                      <button
                        onClick={onMarkAllAsRead}
                        className="p-1.5 rounded-lg text-[var(--tx-text)] bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] transition-colors"
                        title="Mark all as read"
                      >
                        <CheckCheck className="w-4 h-4" />
                      </button>
                    )}

                    {onClearAlerts && alerts.length > 0 && (
                      <button
                        onClick={onClearAlerts}
                        className="p-1.5 rounded-lg text-[var(--tx-text)] bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] transition-colors"
                        title="Clear all alerts"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      onClick={onClose}
                      className="p-1.5 rounded-lg text-[var(--tx-text)] bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] transition-colors"
                      aria-label="Close alerts drawer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 relative">
                  <Search className="w-3.5 h-3.5 text-[var(--tx-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={filterQuery}
                    onChange={(e) => setFilterQuery(e.target.value)}
                    placeholder="Filter by keyword, applicant, case ID..."
                    className="w-full pl-9 pr-7 py-1.5 text-xs rounded-xl glass-input focus:outline-none"
                  />
                  {filterQuery && (
                    <button
                      onClick={() => setFilterQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--tx-muted)] hover:text-[var(--tx-text)]"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] font-bold no-scrollbar">
                  {[
                    { id: 'all', label: 'All', count: alerts.length },
                    { id: 'critical', label: 'Critical', count: criticalCount },
                    { id: 'warning', label: 'Warnings', count: warningCount },
                    { id: 'success', label: 'Certified' },
                    { id: 'info', label: 'System' }
                  ].map((tab) => {
                    const isActive = activeFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setActiveFilter(tab.id as FilterCategory)}
                        className={`px-2.5 py-1 rounded-lg transition-all shrink-0 flex items-center gap-1.5 cursor-pointer border border-[var(--tx-border)] ${
                          isActive
                            ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                            : 'bg-[var(--tx-bg)] text-[var(--tx-text)] hover:bg-[var(--tx-highlight)]'
                        }`}
                      >
                        <span>{tab.label}</span>
                        {tab.count !== undefined && tab.count > 0 && (
                          <span
                            className={`text-[9px] px-1 rounded-full font-bold ${
                              isActive
                                ? 'bg-[var(--tx-bg)] text-[var(--tx-text)]'
                                : 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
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

              <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-2.5">
                {filteredAlerts.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="py-16 text-center text-xs text-[var(--tx-muted)] flex flex-col items-center justify-center"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex items-center justify-center mb-3">
                      <Inbox className="w-6 h-6" />
                    </div>
                    <p className="font-bold text-[var(--tx-text)] text-sm">
                      {filterQuery ? 'No matching alerts' : 'No security alerts in queue'}
                    </p>
                    <p className="text-[11px] text-[var(--tx-muted)] mt-1 max-w-[240px]">
                      {filterQuery
                        ? 'Try searching with a different term.'
                        : 'Forensic engine continuous telemetry is operating with zero unresolved flags.'}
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
                        className={`group relative p-3.5 rounded-2xl transition-all cursor-pointer ${getCardStyle(
                          alert.type,
                          isUnread
                        )}`}
                      >
                        {isUnread && (
                          <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-[var(--tx-cta)]" />
                        )}

                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <div className="p-1.5 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] shrink-0">
                              {getIcon(alert.type)}
                            </div>
                            <span className="text-xs font-bold text-[var(--tx-text)] tracking-tight min-w-0 truncate">
                              {alert.title}
                            </span>
                          </div>

                          <span className="text-[10px] text-[var(--tx-muted)] flex items-center gap-1 shrink-0 font-mono whitespace-nowrap">
                            <Clock className="w-3 h-3" />
                            {alert.timestamp}
                          </span>
                        </div>

                        <p className="text-[11px] text-[var(--tx-text)] mt-2 leading-relaxed pl-[38px]">
                          {alert.message}
                        </p>

                        <div className="mt-2.5 pl-[38px] flex items-center justify-between gap-2 text-[11px]">
                          {alert.caseId ? (
                            <span className="inline-flex items-center gap-1 text-[var(--tx-cta)] font-mono font-bold group-hover:underline min-w-0 truncate">
                              <span className="truncate">Inspect {alert.caseId}</span>
                              <ArrowRight className="w-3 h-3 shrink-0 transition-transform group-hover:translate-x-0.5" />
                            </span>
                          ) : (
                            <span className="text-[10px] text-[var(--tx-muted)] font-mono">System Audit Log</span>
                          )}

                          {onDismissAlert && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDismissAlert(alert.id);
                              }}
                              className="text-[var(--tx-muted)] hover:text-[var(--tx-cta)] p-1 rounded-md transition-colors opacity-100 md:opacity-0 md:group-hover:opacity-100 shrink-0 cursor-pointer"
                              aria-label="Dismiss this alert"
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

            <div className="px-3 pt-3 pb-[max(env(safe-area-inset-bottom,0px),0.75rem)] border-t border-[var(--tx-border)] bg-[var(--tx-bg)] flex items-center justify-between text-[10px] text-[var(--tx-muted)] font-mono">
              <span>TrustX Enclave v2.4</span>
              <span className="flex items-center gap-1 font-bold text-[var(--tx-text)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--tx-cta)] animate-pulse" />
                Live Heuristics Active
              </span>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
