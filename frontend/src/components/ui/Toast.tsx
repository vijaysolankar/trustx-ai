import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  X,
  ExternalLink,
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
    const interval = 30; // update progress every 30ms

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
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />,
      border: 'border-emerald-500/40 hover:border-emerald-400',
      glow: 'shadow-[0_0_25px_rgba(24,214,160,0.2)]',
      bg: 'bg-[#061622]/95',
      badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
      progress: 'bg-emerald-400'
    },
    error: {
      icon: <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />,
      border: 'border-rose-500/40 hover:border-rose-400',
      glow: 'shadow-[0_0_25px_rgba(255,85,118,0.2)]',
      bg: 'bg-[#180812]/95',
      badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
      progress: 'bg-rose-400'
    },
    warning: {
      icon: <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />,
      border: 'border-amber-500/40 hover:border-amber-400',
      glow: 'shadow-[0_0_25px_rgba(255,181,71,0.2)]',
      bg: 'bg-[#1a1408]/95',
      badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      progress: 'bg-amber-400'
    },
    info: {
      icon: <Info className="w-5 h-5 text-[#21D4FD] shrink-0" />,
      border: 'border-[#21D4FD]/40 hover:border-[#21D4FD]',
      glow: 'shadow-[0_0_25px_rgba(33,212,253,0.2)]',
      bg: 'bg-[#08182b]/95',
      badge: 'bg-[#21D4FD]/20 text-[#21D4FD] border-[#21D4FD]/30',
      progress: 'bg-[#21D4FD]'
    }
  }[toast.type];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12, scale: 0.95, filter: 'blur(2px)' }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      exit={{ opacity: 0, scale: 0.9, y: -6, filter: 'blur(2px)' }}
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
      className={`pointer-events-auto relative overflow-hidden rounded-2xl border backdrop-blur-2xl ${config.bg} ${config.border} ${config.glow} shadow-[0_16px_40px_rgba(0,0,0,0.6)] transition-all cursor-grab active:cursor-grabbing group`}
    >
      {/* Top Ambient Glow Bar */}
      <div className={`h-[2px] w-full ${config.progress} opacity-60`} />

      <div className="p-3.5 sm:p-4 flex items-start gap-3">
        {/* Type Icon with Ambient Ring */}
        <div className="mt-0.5 p-1.5 rounded-xl bg-black/40 border border-white/10 shrink-0">
          {config.icon}
        </div>

        {/* Content Body */}
        <div className="flex-1 min-w-0 pr-1">
          <div className="flex items-center gap-2 mb-0.5">
            <h4 className="text-xs sm:text-sm font-bold text-white tracking-tight leading-tight truncate">
              {toast.title}
            </h4>
            <span className={`text-[9px] uppercase font-mono font-bold px-1.5 py-0.2 rounded border ${config.badge}`}>
              {toast.type}
            </span>
          </div>

          <p className="text-[11px] sm:text-xs text-slate-300 leading-relaxed break-words">
            {toast.message}
          </p>

          {/* Optional Action Button */}
          {toast.actionLabel && toast.onAction && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                toast.onAction!();
                onDismiss(toast.id);
              }}
              className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[#21D4FD] hover:text-white text-[11px] font-semibold border border-white/15 transition-all shadow-sm"
            >
              <span>{toast.actionLabel}</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Dismiss Button */}
        <button
          onClick={() => onDismiss(toast.id)}
          className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors shrink-0"
          aria-label="Dismiss notification"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Dynamic Animated Progress Countdown Line */}
      <div className="h-[2px] w-full bg-black/40 overflow-hidden">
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
      className="fixed z-50 bottom-28 md:bottom-6 right-3 sm:right-6 left-3 sm:left-auto max-w-sm w-full pointer-events-none flex flex-col gap-2.5"
    >
      <AnimatePresence mode="popLayout">
        {toasts.slice(-4).map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </AnimatePresence>
    </div>
  );
};
