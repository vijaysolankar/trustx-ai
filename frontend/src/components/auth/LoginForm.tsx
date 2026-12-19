import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, AlertCircle, Shield } from 'lucide-react';
import {
  loginUser,
  loginWithGoogleProvider,
  loginWithMicrosoftProvider,
  isApplicantRole,
  isOfficerRole
} from '../../api';
import { AuthUser } from '../../types';
import { SocialLoginButtons } from './SocialLoginButtons';
import { OfficerLoginModal } from './OfficerLoginModal';

export type PortalRole = 'applicant' | 'reviewer';

interface LoginFormProps {
  onSuccess: (user: AuthUser, portalRole?: PortalRole) => void;
  onNavigateToSignUp: () => void;
  onNavigateToForgotPassword: () => void;
  initialError?: string | null;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  onSuccess,
  onNavigateToSignUp,
  onNavigateToForgotPassword,
  initialError = null
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'google' | 'microsoft' | null>(null);
  const [error, setError] = useState<string | null>(initialError);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isOfficerModalOpen, setIsOfficerModalOpen] = useState(false);
  const officerTriggerRef = useRef<HTMLButtonElement>(null);

  const routeAuthenticatedUser = (user: AuthUser) => {
    const resolvedPortalRole: PortalRole =
      isOfficerRole(user?.role) && !isApplicantRole(user?.role) ? 'reviewer' : 'applicant';
    onSuccess(user, resolvedPortalRole);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setEmailError(null);
    setPasswordError(null);
    const trimmedEmail = email.trim();
    let hasFieldError = false;
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError('Please enter a valid email address.');
      hasFieldError = true;
    }
    if (!password || password.length < 6) {
      setPasswordError('Please enter your password.');
      hasFieldError = true;
    }
    if (hasFieldError) {
      return;
    }

    setLoading(true);
    try {
      const response = await loginUser(trimmedEmail, password, true);
      routeAuthenticatedUser(response.user);
    } catch (err: any) {
      setError(err?.message || 'Unable to sign in. Please verify your credentials and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setSocialLoading('google');
    try {
      const response = await loginWithGoogleProvider(true);
      if (response?.redirected) {
        return;
      }
      if (response?.user) {
        routeAuthenticatedUser(response.user);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to complete Google sign-in. Please try again.');
    } finally {
      setSocialLoading(null);
    }
  };

  const handleMicrosoftSignIn = async () => {
    setError(null);
    setSocialLoading('microsoft');
    try {
      const response = await loginWithMicrosoftProvider(true);
      if (response?.redirected) {
        return;
      }
      if (response?.user) {
        routeAuthenticatedUser(response.user);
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
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Log in
        </h1>
        <p className="text-sm tx-auth-muted mt-1">
          Sign in with your email and password to access TrustX AI.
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

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label className="block text-sm font-semibold mb-1.5" htmlFor="login-email">
            Email
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailError) setEmailError(null);
            }}
            placeholder="name@example.com"
            required
            autoComplete="username"
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? 'login-email-error' : undefined}
            className={`tx-auth-pill-input px-4 py-2.5 ${emailError ? 'border-red-600 dark:border-red-400' : ''}`}
          />
          {emailError && (
            <p id="login-email-error" role="alert" className="mt-1.5 text-sm font-medium text-red-700 dark:text-red-300">
              {emailError}
            </p>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label className="text-sm font-semibold" htmlFor="login-password">
              Password
            </label>
            <button
              type="button"
              onClick={onNavigateToForgotPassword}
              className="tx-auth-link min-h-[44px] px-1 inline-flex items-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C33] dark:focus-visible:ring-[#5EEAD4] rounded-lg"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative flex items-center">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (passwordError) setPasswordError(null);
              }}
              placeholder="Enter password"
              required
              autoComplete="current-password"
              aria-invalid={Boolean(passwordError)}
              aria-describedby={passwordError ? 'login-password-error' : undefined}
              className={`tx-auth-pill-input pl-4 pr-12 py-2.5 ${passwordError ? 'border-red-600 dark:border-red-400' : ''}`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-1 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full tx-auth-muted hover:opacity-80 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C33] dark:focus-visible:ring-[#5EEAD4]"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
            </button>
          </div>
          {passwordError && (
            <p id="login-password-error" role="alert" className="mt-1.5 text-sm font-medium text-red-700 dark:text-red-300">
              {passwordError}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading || socialLoading !== null}
          className="tx-auth-primary-btn w-full px-5 py-2.5 shadow-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0F4C33] dark:focus-visible:ring-[#5EEAD4]"
        >
          {loading ? (
            <>
              <span
                className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"
                aria-hidden="true"
              />
              <span>Logging in...</span>
            </>
          ) : (
            <span>Log in</span>
          )}
        </button>
      </form>

      {/* Divider */}
      <div className="my-5 flex items-center gap-3" role="separator" aria-label="or log in with">
        <span className="flex-1 h-px bg-[#B7CEC2] dark:bg-[#23533F]" />
        <span className="text-sm tx-auth-muted font-medium">or log in with</span>
        <span className="flex-1 h-px bg-[#B7CEC2] dark:bg-[#23533F]" />
      </div>

      {/* Social Sign-In Buttons */}
      <SocialLoginButtons
        onGoogleClick={handleGoogleSignIn}
        onMicrosoftClick={handleMicrosoftSignIn}
        googleLoading={socialLoading === 'google'}
        microsoftLoading={socialLoading === 'microsoft'}
        disabled={loading}
        googleLabel="Continue with Google"
      />

      {/* Applicant Registration & Secondary Officer Login Trigger */}
      <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-4 border-t border-[#CBE0D4] dark:border-[#1E4736]">
        <div className="text-sm tx-auth-muted">
          <span>New applicant? </span>
          <button
            type="button"
            onClick={onNavigateToSignUp}
            className="tx-auth-link min-h-[44px] inline-flex items-center px-1 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C33] dark:focus-visible:ring-[#5EEAD4]"
          >
            Create account
          </button>
        </div>

        <button
          ref={officerTriggerRef}
          type="button"
          data-testid="open-officer-login"
          onClick={() => setIsOfficerModalOpen(true)}
          className="tx-auth-link min-h-[44px] px-3 rounded-full border border-[#8AA99A] dark:border-[#3E755E] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#ECF5EF] dark:hover:bg-[#134430] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C33] dark:focus-visible:ring-[#5EEAD4]"
        >
          <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Officer login</span>
        </button>
      </div>

      <OfficerLoginModal
        isOpen={isOfficerModalOpen}
        onClose={() => setIsOfficerModalOpen(false)}
        triggerRef={officerTriggerRef}
        onOfficerAuthenticated={(user) => {
          setIsOfficerModalOpen(false);
          onSuccess(user, 'reviewer');
        }}
      />
    </motion.div>
  );
};
export default LoginForm;
