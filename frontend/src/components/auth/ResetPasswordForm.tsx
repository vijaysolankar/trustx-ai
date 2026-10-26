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
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Set New Passcode
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-text-secondary mt-1">
          Validate your one-time token and establish a new secure encryption secret.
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

      {isSuccess ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-4"
        >
          <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-500 dark:text-emerald-400 mt-0.5" />
            <div>
              <p className="font-semibold text-emerald-700 dark:text-emerald-300 mb-1">Passcode Updated Successfully</p>
              <p className="text-emerald-800/90 dark:text-emerald-200/90 leading-relaxed text-xs">
                Your new credential passcode has been hashed with bcrypt and updated in the security registry. The recovery token has been permanently invalidated.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onNavigateToLogin}
            className="w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm text-slate-950 bg-gradient-to-r from-[#21D4FD] to-[#1687FF] hover:opacity-95 shadow-[0_0_20px_rgba(33,212,253,0.35)] transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Proceed to Sign In</span>
          </button>
        </motion.div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Token */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-text-secondary mb-1" htmlFor="reset-token">
              One-Time Recovery Token
            </label>
            <div className="relative">
              <Key className="w-4 h-4 text-slate-400 dark:text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reset-token"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste recovery token"
                required
                className="w-full pl-10 pr-3.5 py-2 text-xs sm:text-sm rounded-xl glass-input placeholder-slate-400 dark:placeholder-slate-500 text-slate-900 dark:text-white font-mono focus:outline-none"
              />
            </div>
          </div>

          {/* New Password */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-text-secondary mb-1" htmlFor="reset-new-password">
              New Security Passcode
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 dark:text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reset-new-password"
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                required
                autoComplete="new-password"
                className="w-full pl-10 pr-10 py-2 text-xs sm:text-sm rounded-xl glass-input placeholder-slate-400 dark:placeholder-slate-500 text-slate-900 dark:text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-text-secondary hover:text-slate-800 dark:hover:text-white transition-colors p-1"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-text-secondary mb-1" htmlFor="reset-confirm-password">
              Confirm New Passcode
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 dark:text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reset-confirm-password"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new passcode"
                required
                autoComplete="new-password"
                className="w-full pl-10 pr-3.5 py-2 text-xs sm:text-sm rounded-xl glass-input placeholder-slate-400 dark:placeholder-slate-500 text-slate-900 dark:text-white focus:outline-none"
              />
            </div>
          </div>

          <motion.button
            type="submit"
            disabled={loading}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            className="w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm text-slate-950 bg-gradient-to-r from-[#21D4FD] to-[#1687FF] hover:opacity-95 shadow-[0_0_20px_rgba(33,212,253,0.35)] transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer mt-2"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
            ) : (
              <span>Update Passcode & Finalize</span>
            )}
          </motion.button>

          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={onNavigateToLogin}
              className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-text-secondary hover:text-slate-900 dark:hover:text-white transition-colors"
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
