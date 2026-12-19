import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  AlertCircle,
  UserCheck,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import { loginUser, isApplicantRole, logoutUser } from '../../api';
import { AuthUser } from '../../types';

export type PortalRole = 'applicant' | 'reviewer';

interface LoginFormProps {
  onSuccess: (user: AuthUser, portalRole?: PortalRole) => void;
  onNavigateToSignUp: () => void;
  onNavigateToForgotPassword: () => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  onSuccess,
  onNavigateToSignUp,
  onNavigateToForgotPassword
}) => {
  const [selectedRole, setSelectedRole] = useState<PortalRole>('reviewer');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password || password.length < 6) {
      setError('Please enter your security passcode.');
      return;
    }

    setLoading(true);

    try {
      const response = await loginUser(trimmedEmail, password, rememberMe, selectedRole);
      const userRole = response?.user?.role;
      if (selectedRole === 'reviewer' && isApplicantRole(userRole)) {
        await logoutUser().catch(() => {});
        setError(
          'Access denied: This account is registered as an Applicant and cannot access the Officer/Reviewer Workstation. Select Applicant to sign in.'
        );
        return;
      }
      if (selectedRole === 'applicant' && userRole && !isApplicantRole(userRole)) {
        await logoutUser().catch(() => {});
        setError(
          'Access denied: Officer/Reviewer accounts must sign in using the Reviewer portal role.'
        );
        return;
      }
      onSuccess(response.user, selectedRole);
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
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
          Welcome back
        </h2>
        <p className="text-xs sm:text-sm text-[var(--tx-muted)] mt-1">
          Select your workspace role and sign in with your TrustX AI credentials.
        </p>
      </div>

      {/* Role Selection Cards: Applicant vs. Reviewer */}
      <div className="mb-5" role="radiogroup" aria-label="Select portal role">
        <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tx-muted)] mb-2">
          1. Select Portal Role
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Applicant Role Card */}
          <button
            type="button"
            data-testid="role-card-applicant"
            aria-pressed={selectedRole === 'applicant'}
            onClick={() => setSelectedRole('applicant')}
            className={`p-3.5 rounded-2xl text-left transition-all cursor-pointer flex flex-col justify-between gap-2 border-2 ${
              selectedRole === 'applicant'
                ? 'bg-[var(--tx-highlight)] border-[var(--tx-cta)] shadow-md'
                : 'bg-[var(--tx-bg)] border-[var(--tx-border)] hover:bg-[var(--tx-highlight)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)] flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <span className="text-sm font-extrabold text-[var(--tx-text)] truncate">Applicant</span>
              </div>
              {selectedRole === 'applicant' ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--tx-cta)] text-[var(--tx-cta-text)] flex items-center gap-1 shrink-0 whitespace-nowrap">
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  Selected
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--tx-surface)] text-[var(--tx-text)] border border-[var(--tx-border)] shrink-0 whitespace-nowrap">
                  Intake
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--tx-text)] leading-snug">
              Submit identity documents, selfie capture &amp; consent for verification.
            </p>
          </button>

          {/* Reviewer Role Card */}
          <button
            type="button"
            data-testid="role-card-reviewer"
            aria-pressed={selectedRole === 'reviewer'}
            onClick={() => setSelectedRole('reviewer')}
            className={`p-3.5 rounded-2xl text-left transition-all cursor-pointer flex flex-col justify-between gap-2 border-2 ${
              selectedRole === 'reviewer'
                ? 'bg-[var(--tx-highlight)] border-[var(--tx-cta)] shadow-md'
                : 'bg-[var(--tx-bg)] border-[var(--tx-border)] hover:bg-[var(--tx-highlight)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <span className="text-sm font-extrabold text-[var(--tx-text)] truncate">Reviewer</span>
              </div>
              {selectedRole === 'reviewer' ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--tx-cta)] text-[var(--tx-cta-text)] flex items-center gap-1 shrink-0 whitespace-nowrap">
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  Selected
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--tx-surface)] text-[var(--tx-text)] border border-[var(--tx-border)] shrink-0 whitespace-nowrap">
                  Queue
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--tx-text)] leading-snug">
              Inspect OCR diff tables, forensic advisories &amp; adjudicate cases.
            </p>
          </button>
        </div>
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

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-[var(--tx-text)] mb-1.5" htmlFor="login-email">
            {selectedRole === 'applicant' ? 'Applicant / Officer Email Address' : 'Reviewer Email Address'}
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[var(--tx-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="login-email"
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

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label className="text-xs font-bold text-[var(--tx-text)]" htmlFor="login-password">
              Security Passcode
            </label>
            <button
              type="button"
              onClick={onNavigateToForgotPassword}
              className="text-[11px] text-[var(--tx-cta)] hover:underline font-bold cursor-pointer"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-[var(--tx-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter passcode"
              required
              autoComplete="current-password"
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

        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-[var(--tx-border)] accent-[var(--tx-cta)] cursor-pointer"
            />
            <span className="text-xs text-[var(--tx-text)] font-medium">Keep session active (7 days)</span>
          </label>
        </div>

        {/* Primary Login CTA */}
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
              <LogIn className="w-4 h-4 shrink-0" />
              <span>
                {selectedRole === 'applicant'
                  ? 'Sign In & Open Applicant Intake'
                  : 'Authenticate & Enter Reviewer Workstation'}
              </span>
            </>
          )}
        </motion.button>
      </form>

      <div className="mt-6 text-center text-xs text-[var(--tx-muted)]">
        <span>Don&apos;t have an account credential? </span>
        <button
          type="button"
          onClick={onNavigateToSignUp}
          className="text-[var(--tx-cta)] hover:underline font-bold cursor-pointer"
        >
          Request Account
        </button>
      </div>
    </motion.div>
  );
};
export default LoginForm;
