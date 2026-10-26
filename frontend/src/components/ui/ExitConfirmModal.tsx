import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, LogOut, X, ShieldAlert } from 'lucide-react';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-hidden">
      {/* Backdrop click */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0"
      />

      {/* Modal Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
        className="w-full max-w-sm glass-panel rounded-3xl border border-glass-border shadow-[0_25px_50px_rgba(0,0,0,0.8),0_0_30px_rgba(255,181,71,0.15)] p-5 sm:p-6 relative z-10 overflow-hidden"
      >
            {/* Close button */}
            <button
              onClick={onClose}
              className="absolute top-4 right-4 p-1.5 rounded-xl text-slate-400 hover:text-white glass-card transition-colors"
              aria-label="Cancel and close"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Icon Header */}
            <div className="flex items-center gap-3 pb-3 border-b border-glass-border">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-[0_0_15px_rgba(255,181,71,0.25)] shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white tracking-tight">
                  Exit TrustX AI?
                </h3>
                <span className="text-[10px] font-mono text-amber-300">
                  Forensic Enclave Session
                </span>
              </div>
            </div>

            {/* Description */}
            <p className="text-xs text-slate-300 mt-3 leading-relaxed">
              Are you sure you want to exit the application? Any unsubmitted case assessments will remain in the secure verification queue.
            </p>

            {/* Actions */}
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 px-3 rounded-xl glass-card text-xs font-semibold text-slate-300 hover:text-white hover:border-slate-400 transition-all text-center"
              >
                Stay in Session
              </button>

              <button
                type="button"
                onClick={onConfirmExit}
                className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white text-xs font-bold shadow-[0_0_15px_rgba(244,63,94,0.4)] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Exit Application</span>
              </button>
            </div>
          </motion.div>
        </div>
  );
};
