import React, { useEffect, useId, useRef, useState } from 'react';
import { Eye, EyeOff, AlertCircle, Shield, X } from 'lucide-react';
import { loginOfficerWithCredentials, loginOfficerWithGoogle } from '../../api';
import { AuthUser } from '../../types';
import { SocialLoginButtons } from './SocialLoginButtons';

interface OfficerLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOfficerAuthenticated: (user: AuthUser) => void;
  triggerRef?: React.RefObject<HTMLButtonElement | null>;
}

export const OfficerLoginModal: React.FC<OfficerLoginModalProps> = ({
  isOpen,
  onClose,
  onOfficerAuthenticated,
  triggerRef
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setEmailError(null);
    setPasswordError(null);

    const prevFocus = (triggerRef?.current || document.activeElement) as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      emailInputRef.current?.focus();
    }, 10);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, [isOpen, onClose, triggerRef]);

  if (!isOpen) return null;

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
      const res = await loginOfficerWithCredentials(trimmedEmail, password, true);
      onOfficerAuthenticated(res.user);
    } catch (err: any) {
      setError(err?.message || 'Unable to verify officer credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleOfficerGoogle = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const res = await loginOfficerWithGoogle(true);
      if (res?.redirected) return;
      if (res?.user) {
        onOfficerAuthenticated(res.user);
      }
    } catch (err: any) {
      setError(err?.message || 'This account does not have officer access');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        data-testid="officer-login-dialog"
        className="tx-auth-card w-full sm:max-w-md rounded-t-[24px] sm:rounded-[28px] p-6 sm:p-7 max-h-[92dvh] overflow-y-auto overscroll-contain shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#0F4C33] dark:bg-[#1B6B4A] text-white flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id={titleId} className="text-xl font-extrabold tracking-tight">
                Officer login
              </h2>
              <p id={descId} className="text-sm tx-auth-muted mt-0.5">
                For authorised staff only
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close officer login dialog"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full tx-auth-muted hover:bg-[#ECF5EF] dark:hover:bg-[#134430] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C33] dark:focus-visible:ring-[#5EEAD4]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            data-testid="officer-login-error"
            className="mb-4 p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/60 border border-red-400 text-red-900 dark:text-red-100 text-sm font-medium flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span className="min-w-0 flex-1 break-words">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label className="block text-sm font-semibold mb-1.5" htmlFor="officer-login-email">
              Email
            </label>
            <input
              ref={emailInputRef}
              id="officer-login-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(null);
              }}
              placeholder="officer@organization.org"
              required
              autoComplete="username"
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? 'officer-login-email-error' : undefined}
              className={`tx-auth-pill-input px-4 py-2.5 ${emailError ? 'border-red-600 dark:border-red-400' : ''}`}
            />
            {emailError && (
              <p id="officer-login-email-error" role="alert" className="mt-1.5 text-sm font-medium text-red-700 dark:text-red-300">
                {emailError}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1.5" htmlFor="officer-login-password">
              Password
            </label>
            <div className="relative flex items-center">
              <input
                id="officer-login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (passwordError) setPasswordError(null);
                }}
                placeholder="Enter staff password"
                required
                autoComplete="current-password"
                aria-invalid={Boolean(passwordError)}
                aria-describedby={passwordError ? 'officer-login-password-error' : undefined}
                className={`tx-auth-pill-input pl-4 pr-12 py-2.5 ${passwordError ? 'border-red-600 dark:border-red-400' : ''}`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-1 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full tx-auth-muted hover:opacity-80 cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
              </button>
            </div>
            {passwordError && (
              <p id="officer-login-password-error" role="alert" className="mt-1.5 text-sm font-medium text-red-700 dark:text-red-300">
                {passwordError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || googleLoading}
            data-testid="officer-login-submit"
            className="tx-auth-primary-btn w-full px-5 py-2.5 flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <span
                  className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"
                  aria-hidden="true"
                />
                <span>Verifying staff access...</span>
              </>
            ) : (
              <span>Log in</span>
            )}
          </button>
        </form>

        <div className="my-4 flex items-center gap-3" role="separator" aria-label="or log in with">
          <span className="flex-1 h-px bg-[#B7CEC2] dark:bg-[#23533F]" />
          <span className="text-sm tx-auth-muted font-medium">or log in with</span>
          <span className="flex-1 h-px bg-[#B7CEC2] dark:bg-[#23533F]" />
        </div>

        <SocialLoginButtons
          onGoogleClick={handleOfficerGoogle}
          googleLoading={googleLoading}
          disabled={loading}
          googleLabel="Continue with Google"
        />
      </div>
    </div>
  );
};
export default OfficerLoginModal;
