import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, Eye, EyeOff, Key, CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react';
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

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please verify both fields.');
      return;
    }

    if (newPassword.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    if (!token.trim()) {
      setError('Please provide a valid one-time recovery token.');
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
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="w-full min-w-0"
    >
      <div className="mb-5 text-center sm:text-left">
        <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--tx-text)]">
          Set New Passcode
        </h2>
        <p className="text-xs sm:text-sm text-[var(--tx-muted)] mt-1">
          Validate your one-time token and establish a new secure encryption secret.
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

      {isSuccess ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-4"
        >
          <div className="p-4 rounded-2xl bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] text-xs sm:text-sm flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-[var(--tx-cta)] mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="font-bold mb-1">Passcode Updated Successfully</p>
              <p className="leading-relaxed text-xs">
                Your new credential passcode has been hashed with bcrypt and updated in the security registry. The recovery token has been permanently invalidated.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onNavigateToLogin}
            className="w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm tx-btn-primary shadow-md flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Proceed to Sign In</span>
          </button>
        </motion.div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[var(--tx-text)] mb-1" htmlFor="reset-token">
              One-Time Recovery Token
            </label>
            <div className="relative">
              <Key className="w-4 h-4 text-[var(--tx-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reset-token"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste recovery token"
                required
                className="w-full pl-10 pr-3.5 py-2.5 text-xs sm:text-sm rounded-xl glass-input font-mono focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--tx-text)] mb-1" htmlFor="reset-new-password">
              New Security Passcode
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[var(--tx-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reset-new-password"
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                required
                autoComplete="new-password"
                className="w-full pl-10 pr-11 py-2.5 text-xs sm:text-sm rounded-xl glass-input focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--tx-muted)] hover:text-[var(--tx-text)] transition-colors p-1 cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--tx-text)] mb-1" htmlFor="reset-confirm-password">
              Confirm New Passcode
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[var(--tx-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reset-confirm-password"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new passcode"
                required
                autoComplete="new-password"
                className="w-full pl-10 pr-3.5 py-2.5 text-xs sm:text-sm rounded-xl glass-input focus:outline-none"
              />
            </div>
          </div>

          <motion.button
            type="submit"
            disabled={loading}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            className="w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm tx-btn-primary shadow-md flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer mt-2"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-[var(--tx-cta-text)] border-t-transparent rounded-full animate-spin" />
            ) : (
              <span>Update Passcode &amp; Finalize</span>
            )}
          </motion.button>

          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={onNavigateToLogin}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--tx-muted)] hover:text-[var(--tx-text)] transition-colors font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Cancel and Return to Sign In</span>
            </button>
          </div>
        </form>
      )}
    </motion.div>
  );
};
export default ResetPasswordForm;
