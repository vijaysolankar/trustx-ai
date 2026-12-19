import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LoginForm, PortalRole } from './LoginForm';
import { SignUpForm } from './SignUpForm';
import { ForgotPasswordForm } from './ForgotPasswordForm';
import { ResetPasswordForm } from './ResetPasswordForm';
import { BotanicalMistyBackdrop, BotanicalPaperCutPanel } from './BotanicalArtwork';
import { TrustXLogo } from '../ui/TrustXLogo';
import { ThemeToggle } from '../ui/ThemeToggle';
import { AuthUser, HealthInfo } from '../../types';

interface AuthContainerProps {
  onAuthSuccess: (user: AuthUser, portalRole?: PortalRole) => void;
  health: HealthInfo | null;
  initialError?: string | null;
}

type AuthViewMode = 'login' | 'signup' | 'forgot_password' | 'reset_password';

export const AuthContainer: React.FC<AuthContainerProps> = ({
  onAuthSuccess,
  health,
  initialError = null
}) => {
  const [viewMode, setViewMode] = useState<AuthViewMode>('login');
  const [resetToken, setResetToken] = useState<string>('');

  const handleNavigateToReset = (token: string) => {
    setResetToken(token);
    setViewMode('reset_password');
  };

  return (
    <div
      data-testid="auth-botanical-shell"
      className="min-h-[100dvh] h-[100dvh] w-full flex flex-col items-center p-4 sm:p-6 md:p-10 relative overflow-y-auto overflow-x-hidden bg-transparent transition-colors duration-200"
    >
      {/* Misty Green Leaf Ambient Background */}
      <BotanicalMistyBackdrop />

      {/* Top Bar: Gateway Status & Accessible Theme Switcher */}
      <div className="w-full max-w-5xl flex items-center justify-between pb-3 sm:pb-4 relative z-20 shrink-0">
        <div className="flex items-center gap-2 text-sm font-medium tx-auth-muted">
          <span
            className={`w-2.5 h-2.5 rounded-full ${health ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-amber-600 dark:bg-amber-400'}`}
            aria-hidden="true"
          />
          <span>TrustX AI Verification Portal</span>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle variant="segmented" size="sm" />
        </div>
      </div>

      {/* Main Botanical Glass Card (Desktop: Two Panels w/ 28px Radius; Mobile < 640px: Frosted Glass Panel w/ 24px Radius) */}
      <motion.div
        initial={{ opacity: 1, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="tx-auth-card w-full max-w-5xl my-auto overflow-hidden grid grid-cols-1 sm:grid-cols-12 relative z-10 shrink-0"
      >
        {/* Left Panel: Auth Form */}
        <div className="sm:col-span-6 lg:col-span-6 tx-botanical-left-panel p-6 sm:p-8 md:p-10 flex flex-col justify-center min-w-0">
          <div className="mb-6 flex items-center justify-between gap-2">
            <TrustXLogo variant="compact" size="md" theme="auto" />
          </div>

          <div className="w-full min-w-0">
            <AnimatePresence mode="wait">
              {viewMode === 'login' && (
                <LoginForm
                  key="login-form"
                  onSuccess={onAuthSuccess}
                  onNavigateToSignUp={() => setViewMode('signup')}
                  onNavigateToForgotPassword={() => setViewMode('forgot_password')}
                  initialError={initialError}
                />
              )}

              {viewMode === 'signup' && (
                <SignUpForm
                  key="signup-form"
                  onSuccess={onAuthSuccess}
                  onNavigateToLogin={() => setViewMode('login')}
                />
              )}

              {viewMode === 'forgot_password' && (
                <ForgotPasswordForm
                  key="forgot-password-form"
                  onNavigateToLogin={() => setViewMode('login')}
                  onNavigateToResetWithToken={handleNavigateToReset}
                />
              )}

              {viewMode === 'reset_password' && (
                <ResetPasswordForm
                  key="reset-password-form"
                  initialToken={resetToken}
                  onNavigateToLogin={() => setViewMode('login')}
                />
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right Panel: Original Layered Paper-Cut Botanical Illustration with Organic Wavy Edge */}
        <BotanicalPaperCutPanel />
      </motion.div>
    </div>
  );
};
export default AuthContainer;
