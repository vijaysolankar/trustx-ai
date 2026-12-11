import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, LogOut, X } from 'lucide-react';

interface ExitConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmExit: () => void;
}

export const ExitConfirmModal: React.FC<ExitConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirmExit
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Exit confirmation"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md overflow-hidden"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
        className="w-full max-w-sm glass-panel rounded-3xl border-2 border-[var(--tx-border)] shadow-2xl p-5 sm:p-6 relative z-10 overflow-hidden"
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-xl text-[var(--tx-text)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] transition-colors"
          aria-label="Cancel and close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 pb-3 border-b border-[var(--tx-border)]">
          <div className="w-10 h-10 rounded-2xl bg-[var(--tx-warning)] border border-[var(--tx-border)] flex items-center justify-center text-[var(--tx-warning-text)] shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-[var(--tx-text)] tracking-tight">
              Exit TrustX AI?
            </h3>
            <span className="text-[10px] font-mono font-bold text-[var(--tx-muted)]">
              Forensic Enclave Session
            </span>
          </div>
        </div>

        <p className="text-xs text-[var(--tx-text)] mt-3 leading-relaxed">
          Are you sure you want to exit the application? Any unsubmitted case assessments will remain in the secure verification queue.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={onClose}
            className="py-2.5 px-3 rounded-xl tx-neumorphic-btn text-xs font-bold text-[var(--tx-text)] text-center cursor-pointer"
          >
            Stay in Session
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={onConfirmExit}
            className="py-2.5 px-3 rounded-xl tx-btn-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Exit Application</span>
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
};
