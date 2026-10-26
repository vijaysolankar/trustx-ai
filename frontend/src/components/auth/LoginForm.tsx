import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, Lock, Eye, EyeOff, LogIn, AlertCircle, Sparkles } from 'lucide-react';
import { loginUser } from '../../api';
import { AuthUser } from '../../types';

interface LoginFormProps {
  onSuccess: (user: AuthUser) => void;
  onNavigateToSignUp: () => void;
  onNavigateToForgotPassword: () => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  onSuccess,
  onNavigateToSignUp,
  onNavigateToForgotPassword
}) => {
  const [email, setEmail] = useState('officer.chen@trustx.ai');
  const [password, setPassword] = useState('TrustX@2026!');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await loginUser(email.trim(), password, rememberMe);
      onSuccess(response.user);
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemoAccount = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError(null);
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
          Officer Sign In
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-text-secondary mt-1">
          Access the TrustX AI forensic workstation & identity review queue.
        </p>
      </div>

      {error && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mb-5 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2.5"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 dark:text-rose-400 mt-0.5" />
          <span className="break-words">{error}</span>
        </motion.div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Email Field */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-text-secondary mb-1.5" htmlFor="login-email">
            Officer Email Address
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 dark:text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="login-email"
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

        {/* Password Field */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-text-secondary" htmlFor="login-password">
              Security Passcode
            </label>
            <button
              type="button"
              onClick={onNavigateToForgotPassword}
              className="text-[11px] text-[#1687FF] dark:text-[#21D4FD] hover:underline font-medium"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 dark:text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter passcode"
              required
              autoComplete="current-password"
              className="w-full pl-10 pr-10 py-2.5 text-xs sm:text-sm rounded-xl glass-input placeholder-slate-400 dark:placeholder-slate-500 text-slate-900 dark:text-white focus:outline-none"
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

        {/* Remember Me */}
        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded bg-slate-100 dark:bg-slate-900/80 border-slate-300 dark:border-glass-border text-[#1687FF] focus:ring-0 focus:ring-offset-0 cursor-pointer accent-[#1687FF]"
            />
            <span className="text-xs text-slate-600 dark:text-text-secondary">Keep session active (7 days)</span>
          </label>
        </div>

        {/* Submit Button */}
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
              <LogIn className="w-4 h-4" />
              <span>Authenticate & Enter Workstation</span>
            </>
          )}
        </motion.button>
      </form>

      {/* Demo Credentials Helper */}
      <div className="mt-5 p-3 rounded-xl bg-slate-100/90 dark:bg-slate-900/50 border border-slate-200 dark:border-glass-border/60">
        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-text-secondary mb-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#1687FF] dark:text-[#21D4FD]" />
            <span>Fast Sign In Accounts</span>
          </div>
          <span className="text-[10px] text-slate-500 dark:text-text-secondary">Click to fill</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fillDemoAccount('officer.chen@trustx.ai', 'TrustX@2026!')}
            className="text-[10px] px-2.5 py-1 rounded-lg glass-card text-slate-700 dark:text-text-secondary hover:text-slate-950 dark:hover:text-white hover:border-[#1687FF]/40 dark:hover:border-[#21D4FD]/40 transition-colors"
          >
            Officer Chen
          </button>
          <button
            type="button"
            onClick={() => fillDemoAccount('analyst.valkyrie@trustx.ai', 'SecurePassword#2026')}
            className="text-[10px] px-2.5 py-1 rounded-lg glass-card text-slate-700 dark:text-text-secondary hover:text-slate-950 dark:hover:text-white hover:border-[#1687FF]/40 dark:hover:border-[#21D4FD]/40 transition-colors"
          >
            Analyst Valkyrie
          </button>
        </div>
      </div>

      {/* Switch to Sign Up */}
      <div className="mt-6 text-center text-xs text-slate-600 dark:text-text-secondary">
        <span>Don't have an officer credential? </span>
        <button
          type="button"
          onClick={onNavigateToSignUp}
          className="text-[#1687FF] dark:text-[#21D4FD] hover:underline font-semibold"
        >
          Request Account
        </button>
      </div>
    </motion.div>
  );
};
export default LoginForm;
