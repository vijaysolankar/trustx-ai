import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';
import {
  registerUser,
  loginWithGoogleProvider,
  loginWithMicrosoftProvider
} from '../../api';
import { AuthUser } from '../../types';
import { PortalRole } from './LoginForm';
import { SocialLoginButtons } from './SocialLoginButtons';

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
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'google' | 'microsoft' | null>(null);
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

    if (!fullName.trim() || fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    if (!termsAccepted) {
      setError('You must accept the terms of service and data governance policy.');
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
        role: 'Applicant',
        terms_accepted: termsAccepted
      });
      onSuccess(response.user, 'applicant');
    } catch (err: any) {
      setError(err?.message || 'Unable to complete registration. Please check your details and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setError(null);
    setSocialLoading('google');
    try {
      const res = await loginWithGoogleProvider(true);
      if (res?.redirected) return;
      if (res?.user) {
        onSuccess(res.user, 'applicant');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to complete Google sign-in. Please try again.');
    } finally {
      setSocialLoading(null);
    }
  };

  const handleMicrosoftSignUp = async () => {
    setError(null);
    setSocialLoading('microsoft');
    try {
      const res = await loginWithMicrosoftProvider(true);
      if (res?.redirected) return;
      if (res?.user) {
        onSuccess(res.user, 'applicant');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to complete Microsoft sign-in. Please try again.');
    } finally {
      setSocialLoading(null);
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
      <div className="mb-5">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Create account
        </h1>
        <p className="text-sm tx-auth-muted mt-1">
          Register an applicant account to complete your identity verification.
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

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div>
          <label className="block text-sm font-semibold mb-1.5" htmlFor="signup-name">
            Full name
          </label>
          <input
            id="signup-name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Priya Sharma"
            required
            autoComplete="name"
            className="tx-auth-pill-input px-4 py-2.5"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1.5" htmlFor="signup-email">
            Email
          </label>
          <input
            id="signup-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            required
            autoComplete="username"
            className="tx-auth-pill-input px-4 py-2.5"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1.5" htmlFor="signup-password">
            Password
          </label>
          <div className="relative flex items-center">
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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

          {password.length > 0 && (
            <div className="mt-2 space-y-1">
              <div className="flex items-center justify-between text-sm tx-auth-muted">
                <span>Password strength</span>
                <span className="font-bold">{strengthLabels[strengthScore - 1] || 'Too Weak'}</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 h-1.5">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={`rounded-full transition-colors ${
                      strengthScore >= step
                        ? strengthScore >= 3
                          ? 'bg-emerald-600'
                          : 'bg-amber-600'
                        : 'bg-[#CBE0D4] dark:bg-[#1E4736]'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1.5" htmlFor="signup-confirm-password">
            Confirm password
          </label>
          <input
            id="signup-confirm-password"
            type={showPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter password"
            required
            autoComplete="new-password"
            className="tx-auth-pill-input px-4 py-2.5"
          />
        </div>

        <div className="pt-1">
          <label className="flex items-start gap-2.5 cursor-pointer select-none min-h-[44px]">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="w-5 h-5 mt-0.5 shrink-0 rounded accent-[#0F4C33] cursor-pointer"
              required
            />
            <span className="text-sm tx-auth-muted leading-snug">
              I agree to the TrustX AI Terms of Service and Forensic Data Governance Policy.
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={loading || socialLoading !== null}
          className="tx-auth-primary-btn w-full px-5 py-2.5 shadow-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <>
              <span
                className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"
                aria-hidden="true"
              />
              <span>Creating account...</span>
            </>
          ) : (
            <span>Create account</span>
          )}
        </button>
      </form>

      <div className="my-4 flex items-center gap-3" role="separator" aria-label="or continue with">
        <span className="flex-1 h-px bg-[#B7CEC2] dark:bg-[#23533F]" />
        <span className="text-sm tx-auth-muted font-medium">or log in with</span>
        <span className="flex-1 h-px bg-[#B7CEC2] dark:bg-[#23533F]" />
      </div>

      <SocialLoginButtons
        onGoogleClick={handleGoogleSignUp}
        onMicrosoftClick={handleMicrosoftSignUp}
        googleLoading={socialLoading === 'google'}
        microsoftLoading={socialLoading === 'microsoft'}
        disabled={loading}
        googleLabel="Continue with Google"
      />

      <div className="mt-5 text-center text-sm tx-auth-muted">
        <span>Already have an account? </span>
        <button
          type="button"
          onClick={onNavigateToLogin}
          className="tx-auth-link min-h-[44px] inline-flex items-center px-1 cursor-pointer"
        >
          Log in
        </button>
      </div>
    </motion.div>
  );
};
export default SignUpForm;
