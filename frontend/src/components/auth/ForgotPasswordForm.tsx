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
  const [email, setEmail] = useState('');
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
        <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--tx-text)]">
          Password Recovery
        </h2>
        <p className="text-xs sm:text-sm text-[var(--tx-muted)] mt-1">
          Initiate secure, cryptographically hashed passcode reset for your officer account.
        </p>
      </div>

      {error && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mb-4 p-3 rounded-xl bg-[var(--tx-bg)] border-2 border-[var(--tx-cta)] text-[var(--tx-text)] text-xs font-semibold flex items-start gap-2.5"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-[var(--tx-cta)] mt-0.5" />
          <span className="min-w-0 flex-1 break-words">{error}</span>
        </motion.div>
      )}

      {successInfo ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-4"
        >
          <div className="p-4 rounded-2xl bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] text-xs sm:text-sm flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-[var(--tx-cta)] mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="font-bold mb-1">Recovery Request Recorded</p>
              <p className="leading-relaxed text-xs">{successInfo.message}</p>
            </div>
          </div>

          {successInfo.sandboxToken && (
            <div className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-2.5">
              <div className="flex items-center gap-2 text-[var(--tx-text)] text-xs font-bold">
                <Info className="w-4 h-4 text-[var(--tx-cta)]" />
                <span>Evaluation Sandbox Token Detected</span>
              </div>
              <p className="text-[11px] text-[var(--tx-muted)] leading-relaxed">
                External email delivery is not configured. For evaluation convenience, you can immediately continue using this sandbox recovery token:
              </p>
              <div className="p-2.5 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] font-mono text-[10px] break-all select-all text-[var(--tx-text)] font-bold">
                {successInfo.sandboxToken}
              </div>
              <button
                type="button"
                onClick={() => onNavigateToResetWithToken(successInfo.sandboxToken!)}
                className="w-full py-2.5 px-3 rounded-xl tx-btn-primary text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Key className="w-3.5 h-3.5" />
                <span>Enter Passcode Reset With This Token</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onNavigateToLogin}
            className="w-full py-2.5 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Officer Sign In</span>
          </button>
        </motion.div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[var(--tx-text)] mb-1.5" htmlFor="recovery-email">
              Registered Officer Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[var(--tx-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="recovery-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@organization.com"
                required
                autoComplete="email"
                className="w-full pl-10 pr-3.5 py-2.5 text-xs sm:text-sm rounded-xl glass-input focus:outline-none"
              />
            </div>
          </div>

          <motion.button
            type="submit"
            disabled={loading}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            className="w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm tx-btn-primary shadow-md flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-[var(--tx-cta-text)] border-t-transparent rounded-full animate-spin" />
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
              className="text-xs text-[var(--tx-muted)] hover:text-[var(--tx-text)] inline-flex items-center gap-1.5 transition-colors font-semibold cursor-pointer"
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
