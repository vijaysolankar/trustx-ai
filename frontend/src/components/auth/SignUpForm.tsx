import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { User, Mail, Lock, Eye, EyeOff, UserPlus, AlertCircle } from 'lucide-react';
import { registerUser } from '../../api';
import { AuthUser } from '../../types';

import { PortalRole } from './LoginForm';

interface SignUpFormProps {
  onSuccess: (user: AuthUser, portalRole?: PortalRole) => void;
  onNavigateToLogin: () => void;
}

export const SignUpForm: React.FC<SignUpFormProps> = ({
  onSuccess,
  onNavigateToLogin
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [role, setRole] = useState('Applicant');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasMinLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  const strengthScore = [hasMinLength, hasUpper, hasNumber, hasSpecial].filter(Boolean).length;
  const strengthLabels = ['Weak', 'Moderate', 'Good', 'Strong'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!termsAccepted) {
      setError('You must accept the terms of service and forensic audit policy.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please verify both fields.');
      return;
    }

    if (!hasMinLength) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    setLoading(true);
    try {
      const response = await registerUser({
        email: email.trim(),
        password,
        full_name: fullName.trim(),
        role,
        terms_accepted: termsAccepted
      });
      const portalRole: PortalRole =
        (response.user?.role || role).toLowerCase() === 'applicant' ? 'applicant' : 'reviewer';
      onSuccess(response.user, portalRole);
    } catch (err: any) {
      setError(err.message || 'Registration failed. An account may already exist with this email.');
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
          {role === 'Applicant' ? 'Create Applicant Account' : 'Create Officer Account'}
        </h2>
        <p className="text-xs sm:text-sm text-[var(--tx-muted)] mt-1">
          {role === 'Applicant'
            ? 'Register to submit your identity documents, complete liveness checks, and receive your TrustX ID.'
            : 'Register your credentials for authorized identity verification & audit access.'}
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

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-bold text-[var(--tx-text)] mb-1" htmlFor="signup-name">
            {role === 'Applicant' ? 'Full Legal Name' : 'Full Name & Officer Designation'}
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-[var(--tx-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="signup-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Inspector Sarah Connor"
              required
              className="w-full pl-10 pr-3.5 py-2.5 text-xs sm:text-sm rounded-xl glass-input focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[var(--tx-text)] mb-1" htmlFor="signup-email">
            {role === 'Applicant' ? 'Email Address' : 'Official Organization Email'}
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[var(--tx-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="signup-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="sarah.connor@agency.gov"
              required
              autoComplete="email"
              className="w-full pl-10 pr-3.5 py-2.5 text-xs sm:text-sm rounded-xl glass-input focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[var(--tx-text)] mb-1" htmlFor="signup-role">
            Account Type / Portal Role
          </label>
          <select
            id="signup-role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl glass-input focus:outline-none cursor-pointer"
          >
            <option value="Applicant">Applicant (Identity Verification Portal)</option>
            <option value="Senior Trust Officer">Senior Trust Officer (Reviewer Portal)</option>
            <option value="Forensic Investigator">Forensic Investigator (Reviewer Portal)</option>
            <option value="Compliance Auditor">Compliance Auditor (Reviewer Portal)</option>
            <option value="Analyst">Trust &amp; Fraud Analyst (Reviewer Portal)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-[var(--tx-text)] mb-1" htmlFor="signup-password">
            Secure Passcode
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[var(--tx-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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

          {password.length > 0 && (
            <div className="mt-1.5 space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-[var(--tx-muted)]">Security Strength:</span>
                <span className="font-bold text-[var(--tx-text)]">
                  {strengthLabels[strengthScore - 1] || 'Too Weak'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1 h-1.5">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={`rounded-full transition-colors border border-[var(--tx-border)] ${
                      strengthScore >= step
                        ? strengthScore >= 3
                          ? 'bg-emerald-500'
                          : 'bg-[var(--tx-cta)]'
                        : 'bg-[var(--tx-bg)]'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-[var(--tx-text)] mb-1" htmlFor="signup-confirm-password">
            Confirm Security Passcode
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[var(--tx-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="signup-confirm-password"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter passcode"
              required
              autoComplete="new-password"
              className="w-full pl-10 pr-3.5 py-2.5 text-xs sm:text-sm rounded-xl glass-input focus:outline-none"
            />
          </div>
        </div>

        <div className="pt-1">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="w-4 h-4 mt-0.5 shrink-0 rounded border-[var(--tx-border)] accent-[var(--tx-cta)] cursor-pointer"
              required
            />
            <span className="text-[11px] text-[var(--tx-muted)] leading-tight">
              I certify authorization to handle confidential identity verification assets and agree to the{' '}
              <span className="text-[var(--tx-cta)] font-bold">TrustX Forensic Governance &amp; Security Policy</span>.
            </span>
          </label>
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
            <>
              <UserPlus className="w-4 h-4" />
              <span>Register Account &amp; Sign In</span>
            </>
          )}
        </motion.button>
      </form>

      <div className="mt-5 text-center text-xs text-[var(--tx-muted)]">
        <span>Already have an account? </span>
        <button
          type="button"
          onClick={onNavigateToLogin}
          className="text-[var(--tx-cta)] hover:underline font-bold cursor-pointer"
        >
          Sign In
        </button>
      </div>
    </motion.div>
  );
};
export default SignUpForm;
