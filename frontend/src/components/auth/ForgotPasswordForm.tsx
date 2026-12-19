import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, AlertCircle, Key, Info } from 'lucide-react';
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
      setError(err?.message || 'Failed to submit recovery request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 1, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="w-full min-w-0"
    >
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Forgot password?
        </h1>
        <p className="text-sm tx-auth-muted mt-1">
          Enter your email address and we will send password reset instructions if an account exists.
        </p>
      </div>

      {error && (
        <div
          className="mb-4 p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/60 border border-red-400 text-red-900 dark:text-red-100 text-sm font-medium flex items-start gap-2.5"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="min-w-0 flex-1 break-words">{error}</span>
        </div>
      )}

      {successInfo ? (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-500/50 text-emerald-950 dark:text-emerald-100 text-sm flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-bold mb-1">Reset instructions sent</p>
              <p className="leading-relaxed">{successInfo.message}</p>
            </div>
          </div>

          {successInfo.sandboxToken && (
            <div className="p-4 rounded-2xl border border-[#8AA99A] dark:border-[#3E755E] space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Info className="w-4 h-4" aria-hidden="true" />
                <span>Evaluation Sandbox Token</span>
              </div>
              <div className="p-2.5 rounded-xl bg-white/80 dark:bg-black/30 border border-[#8AA99A] font-mono text-sm break-all select-all font-bold">
                {successInfo.sandboxToken}
              </div>
              <button
                type="button"
                onClick={() => onNavigateToResetWithToken(successInfo.sandboxToken!)}
                className="tx-auth-primary-btn w-full px-4 py-2.5 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Key className="w-4 h-4" aria-hidden="true" />
                <span>Reset Password With Token</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onNavigateToLogin}
            className="tx-auth-social-btn w-full px-4 py-2.5 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Log in</span>
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold mb-1.5" htmlFor="recovery-email">
              Email
            </label>
            <input
              id="recovery-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
              autoComplete="username"
              className="tx-auth-pill-input px-4 py-2.5"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="tx-auth-primary-btn w-full px-5 py-2.5 flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            <span>{loading ? 'Sending...' : 'Send reset instructions'}</span>
          </button>

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={onNavigateToLogin}
              className="tx-auth-link min-h-[44px] inline-flex items-center gap-1.5 px-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Log in</span>
            </button>
          </div>
        </form>
      )}
    </motion.div>
  );
};
export default ForgotPasswordForm;
