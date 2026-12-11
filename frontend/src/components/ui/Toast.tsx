import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  X,
  ChevronRight
} from 'lucide-react';
import { ToastMessage } from '../../types';

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

interface ToastItemProps {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}

const ToastItem: React.FC<ToastItemProps> = ({ toast, onDismiss }) => {
  const duration = toast.duration || 4500;
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(100);
  const startTimeRef = useRef<number>(Date.now());
  const remainingRef = useRef<number>(duration);

  useEffect(() => {
    if (isPaused) return;

    startTimeRef.current = Date.now();
    const interval = 30;

    const timer = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const newRemaining = Math.max(0, remainingRef.current - elapsed);
      const newPct = (newRemaining / duration) * 100;
      setProgress(newPct);

      if (newRemaining <= 0) {
        clearInterval(timer);
        onDismiss(toast.id);
      }
    }, interval);

    return () => {
      clearInterval(timer);
      const elapsed = Date.now() - startTimeRef.current;
      remainingRef.current = Math.max(0, remainingRef.current - elapsed);
    };
  }, [isPaused, duration, onDismiss, toast.id]);

  const config = {
    success: {
      icon: <CheckCircle2 className="w-5 h-5 text-[var(--tx-cta)] shrink-0" />,
      border: 'border-[var(--tx-border)] hover:border-[var(--tx-cta)]',
      bg: 'bg-[var(--tx-surface)]',
      badge: 'bg-[var(--tx-highlight)] text-[var(--tx-text)] border-[var(--tx-border)]',
      progress: 'bg-[var(--tx-cta)]'
    },
    error: {
      icon: <AlertCircle className="w-5 h-5 text-[var(--tx-cta)] shrink-0" />,
      border: 'border-[var(--tx-cta)]',
      bg: 'bg-[var(--tx-surface)]',
      badge: 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border-[var(--tx-border)]',
      progress: 'bg-[var(--tx-cta)]'
    },
    warning: {
      icon: <AlertTriangle className="w-5 h-5 text-[var(--tx-cta)] shrink-0" />,
      border: 'border-[var(--tx-warning)]',
      bg: 'bg-[var(--tx-surface)]',
      badge: 'bg-[var(--tx-warning)] text-[var(--tx-warning-text)] border-[var(--tx-border)]',
      progress: 'bg-[var(--tx-warning)]'
    },
    info: {
      icon: <Info className="w-5 h-5 text-[var(--tx-cta)] shrink-0" />,
      border: 'border-[var(--tx-border)] hover:border-[var(--tx-cta)]',
      bg: 'bg-[var(--tx-surface)]',
      badge: 'bg-[var(--tx-highlight)] text-[var(--tx-text)] border-[var(--tx-border)]',
      progress: 'bg-[var(--tx-cta)]'
    }
  }[toast.type];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, y: -6 }}
      transition={{
        type: 'spring',
        stiffness: 420,
        damping: 30,
        mass: 0.8
      }}
      drag="x"
      dragConstraints={{ left: -60, right: 260 }}
      onDragEnd={(_, info) => {
        if (info.offset.x > 90 || info.offset.x < -40) {
          onDismiss(toast.id);
        }
      }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className={`pointer-events-auto relative overflow-hidden rounded-2xl border-2 ${config.bg} ${config.border} shadow-xl transition-all cursor-grab active:cursor-grabbing group`}
    >
      <div className={`h-[3px] w-full ${config.progress}`} />

      <div className="p-3.5 sm:p-4 flex items-start gap-3">
        <div className="mt-0.5 p-1.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] shrink-0">
          {config.icon}
        </div>

        <div className="flex-1 min-w-0 pr-1">
          <div className="flex items-center gap-2 mb-0.5">
            <h4 className="text-xs sm:text-sm font-bold text-[var(--tx-text)] tracking-tight leading-tight truncate">
              {toast.title}
            </h4>
            <span className={`text-[9px] uppercase font-mono font-bold px-1.5 py-0.5 rounded border ${config.badge}`}>
              {toast.type}
            </span>
          </div>

          <p className="text-[11px] sm:text-xs text-[var(--tx-text)] leading-relaxed break-words">
            {toast.message}
          </p>

          {toast.actionLabel && toast.onAction && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                toast.onAction!();
                onDismiss(toast.id);
              }}
              className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--tx-cta)] text-[var(--tx-cta-text)] text-[11px] font-bold border border-[var(--tx-border)] transition-all shadow-sm"
            >
              <span>{toast.actionLabel}</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          )}
        </div>

        <button
          onClick={() => onDismiss(toast.id)}
          className="text-[var(--tx-text)] hover:bg-[var(--tx-highlight)] p-1 rounded-lg transition-colors shrink-0"
          aria-label="Dismiss notification"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="h-[2px] w-full bg-[var(--tx-bg)] overflow-hidden">
        <motion.div
          className={`h-full ${config.progress}`}
          style={{ width: `${progress}%` }}
          transition={{ ease: 'linear', duration: 0.03 }}
        />
      </div>
    </motion.div>
  );
};

export const ToastContainer: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="toast-container fixed z-[70] bottom-[calc(6.5rem+env(safe-area-inset-bottom,0px))] md:bottom-6 right-3 sm:right-6 left-3 sm:left-auto max-w-sm w-auto sm:w-full pointer-events-none flex flex-col gap-2.5"
    >
      <AnimatePresence mode="popLayout">
        {toasts.slice(-4).map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </AnimatePresence>
    </div>
  );
};
