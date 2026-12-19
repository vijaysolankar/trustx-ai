import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react';
import { confirmPasswordReset } from '../../api';

interface ResetPasswordFormProps {
  initialToken?: string;
  onNavigateToLogin: () => void;
}

export const ResetPasswordForm: React.FC<ResetPasswordFormProps> = ({
  initialToken = '',
  onNavigateToLogin
}) => {
  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!token.trim()) {
      setError('Please provide a valid one-time recovery token.');
      return;
    }

    if (newPassword.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please verify both fields.');
      return;
    }

    setLoading(true);
    try {
      await confirmPasswordReset({
        token: token.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword
      });
      setIsSuccess(true);
    } catch (err: any) {
      setError(err.message || 'Password reset failed. The token may be expired or already used.');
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
          Reset password
        </h1>
        <p className="text-sm tx-auth-muted mt-1">
          Enter your recovery token and choose a new password.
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

      {isSuccess ? (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-500/50 text-emerald-950 dark:text-emerald-100 text-sm flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-bold mb-1">Password updated</p>
              <p className="leading-relaxed">
                Your new password has been saved and the recovery token has been invalidated.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onNavigateToLogin}
            className="tx-auth-primary-btn w-full px-5 py-2.5 flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Log in</span>
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label className="block text-sm font-semibold mb-1.5" htmlFor="reset-token">
              Recovery token
            </label>
            <input
              id="reset-token"
              type="text"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste recovery token"
              required
              className="tx-auth-pill-input px-4 py-2.5 font-mono"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1.5" htmlFor="reset-new-password">
              New password
            </label>
            <div className="relative flex items-center">
              <input
                id="reset-new-password"
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                required
                autoComplete="new-password"
                className="tx-auth-pill-input pl-4 pr-12 py-2.5"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-1 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full tx-auth-muted hover:opacity-80 cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1.5" htmlFor="reset-confirm-password">
              Confirm new password
            </label>
            <input
              id="reset-confirm-password"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              required
              autoComplete="new-password"
              className="tx-auth-pill-input px-4 py-2.5"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="tx-auth-primary-btn w-full px-5 py-2.5 flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <span
                  className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"
                  aria-hidden="true"
                />
                <span>Updating password...</span>
              </>
            ) : (
              <span>Update password</span>
            )}
          </button>

          <div className="pt-1 text-center">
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
export default ResetPasswordForm;
