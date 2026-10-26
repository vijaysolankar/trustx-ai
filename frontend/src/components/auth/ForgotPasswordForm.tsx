import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, ArrowLeft, Send, CheckCircle2, AlertCircle, Key, Info } from 'lucide-react';
import { requestPasswordReset } from '../../api';

interface ForgotPasswordFormProps {
  onNavigateToLogin: () => void;
  onNavigateToResetWithToken: (token: string) => void;
}

export const ForgotPasswordForm: React.FC<ForgotPasswordFormProps> = ({
  onNavigateToLogin,
  onNavigateToResetWithToken
}) => {
  const [email, setEmail] = useState('officer.chen@trustx.ai');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{ message: string; sandboxToken?: string | null } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await requestPasswordReset(email.trim());
      setSuccessInfo({
        message: res.message,
        sandboxToken: res.reset_token
      });
    } catch (err: any) {
      setError(err.message || 'Failed to submit recovery request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 1, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="w-full min-w-0"
    >
      <div className="mb-6 text-center sm:text-left">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Password Recovery
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-text-secondary mt-1">
          Initiate secure, cryptographically hashed passcode reset for your officer account.
        </p>
      </div>

      {error && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2.5"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 dark:text-rose-400 mt-0.5" />
          <span className="break-words">{error}</span>
        </motion.div>
      )}

      {successInfo ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-4"
        >
          <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-500 dark:text-emerald-400 mt-0.5" />
            <div>
              <p className="font-semibold text-emerald-700 dark:text-emerald-300 mb-1">Recovery Request Recorded</p>
              <p className="text-emerald-800/90 dark:text-emerald-200/90 leading-relaxed text-xs">
                {successInfo.message}
              </p>
            </div>
          </div>

          {successInfo.sandboxToken && (
            <div className="p-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 space-y-2.5">
              <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-300 text-xs font-semibold">
                <Info className="w-4 h-4 text-[#1687FF] dark:text-cyan-400" />
                <span>Evaluation Sandbox Token Detected</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-text-secondary leading-relaxed">
                External email delivery is not configured. For evaluation convenience, you can immediately continue using this sandbox recovery token:
              </p>
              <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-glass-border font-mono text-[10px] break-all select-all text-[#1687FF] dark:text-[#21D4FD]">
                {successInfo.sandboxToken}
              </div>
              <button
                type="button"
                onClick={() => onNavigateToResetWithToken(successInfo.sandboxToken!)}
                className="w-full py-2 px-3 rounded-xl bg-[#1687FF] text-white text-xs font-semibold hover:bg-blue-600 transition-colors flex items-center justify-center gap-1.5"
              >
                <Key className="w-3.5 h-3.5" />
                <span>Enter Passcode Reset With This Token</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onNavigateToLogin}
            className="w-full py-2.5 rounded-xl glass-card text-xs font-semibold text-slate-700 dark:text-text-secondary hover:text-slate-900 dark:hover:text-white flex items-center justify-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Officer Sign In</span>
          </button>
        </motion.div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-text-secondary mb-1.5" htmlFor="recovery-email">
              Registered Officer Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 dark:text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="recovery-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="officer.chen@trustx.ai"
                required
                autoComplete="email"
                className="w-full pl-10 pr-3.5 py-2.5 text-xs sm:text-sm rounded-xl glass-input placeholder-slate-400 dark:placeholder-slate-500 text-slate-900 dark:text-white focus:outline-none"
              />
            </div>
          </div>

          <motion.button
            type="submit"
            disabled={loading}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            className="w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm text-slate-950 bg-gradient-to-r from-[#21D4FD] to-[#1687FF] hover:opacity-95 shadow-[0_0_20px_rgba(33,212,253,0.35)] transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Send Reset Authorization</span>
              </>
            )}
          </motion.button>

          <div className="text-center pt-2">
            <button
              type="button"
              onClick={onNavigateToLogin}
              className="text-xs text-slate-600 dark:text-text-secondary hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </button>
          </div>
        </form>
      )}
    </motion.div>
  );
};
export default ForgotPasswordForm;
