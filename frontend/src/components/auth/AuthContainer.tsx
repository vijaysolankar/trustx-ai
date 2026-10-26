import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Layers, Cpu, Database } from 'lucide-react';
import { LoginForm } from './LoginForm';
import { SignUpForm } from './SignUpForm';
import { ForgotPasswordForm } from './ForgotPasswordForm';
import { ResetPasswordForm } from './ResetPasswordForm';
import { TrustXLogo } from '../ui/TrustXLogo';
import { ThemeToggle } from '../ui/ThemeToggle';
import { AuthUser, HealthInfo } from '../../types';

interface AuthContainerProps {
  onAuthSuccess: (user: AuthUser) => void;
  health: HealthInfo | null;
}

type AuthViewMode = 'login' | 'signup' | 'forgot_password' | 'reset_password';

export const AuthContainer: React.FC<AuthContainerProps> = ({
  onAuthSuccess,
  health
}) => {
  const [viewMode, setViewMode] = useState<AuthViewMode>('login');
  const [resetToken, setResetToken] = useState<string>('');

  const handleNavigateToReset = (token: string) => {
    setResetToken(token);
    setViewMode('reset_password');
  };

  return (
    <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center p-3 sm:p-6 md:p-10 relative overflow-y-auto overflow-x-hidden bg-slate-50 dark:bg-[#06101F] transition-colors duration-200">
      
      {/* Background Decorative Glows - strictly contained inside an overflow-hidden wrapper to prevent horizontal scrolling */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute -top-32 -left-32 w-80 sm:w-96 h-80 sm:h-96 rounded-full bg-[#1687FF]/15 blur-[120px]" />
        <div className="absolute -bottom-32 -right-32 w-80 sm:w-96 h-80 sm:h-96 rounded-full bg-[#21D4FD]/12 blur-[140px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 sm:w-[500px] h-96 sm:h-[500px] rounded-full bg-[#7965FF]/10 blur-[150px]" />
      </div>

      {/* Top Floating Controls: Theme Switcher Accessible to Unauthenticated Users */}
      <div className="w-full max-w-5xl flex items-center justify-between pb-3 sm:pb-4 relative z-20 shrink-0">
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-block text-[11px] font-mono text-slate-500 dark:text-text-secondary">
            TrustX AI Forensic Gateway
          </span>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle variant="segmented" size="sm" />
        </div>
      </div>

      {/* Main Container Card: Uses my-auto for perfect centering on tall screens and safe scrollability on short screens */}
      <motion.div
        initial={{ opacity: 1, scale: 0.98, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-5xl my-auto rounded-3xl glass-panel border border-slate-200 dark:border-glass-border shadow-[0_20px_60px_rgba(0,0,0,0.15)] dark:shadow-[0_20px_60px_rgba(0,0,0,0.6),0_0_35px_rgba(33,212,253,0.12)] overflow-hidden flex flex-col lg:flex-row relative z-10 shrink-0"
      >
        {/* Left Side Showcase (Desktop Split) */}
        <div className="hidden lg:flex lg:w-5/12 bg-gradient-to-b from-slate-100/90 via-slate-50/95 to-white/95 dark:from-[#0B1A33]/90 dark:via-[#071324]/90 dark:to-[#040B17]/95 p-8 flex-col justify-between border-r border-slate-200 dark:border-glass-border relative overflow-hidden">
          {/* Subtle accent glow */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-[#21D4FD]/10 rounded-full blur-3xl pointer-events-none" />

          <div>
            {/* Brand Logo & Name */}
            <div className="mb-8">
              <TrustXLogo variant="full" size="lg" theme="auto" showTagline={true} />
            </div>

            {/* Core Capability Badges */}
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl glass-card flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Layers className="w-4 h-4 text-[#21D4FD]" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white">Multi-Modal Fusion Engine</h4>
                  <p className="text-[11px] text-slate-600 dark:text-text-secondary mt-0.5 leading-relaxed">
                    Weighted synthesis of document forensics, biometric liveness, and contextual telemetry.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl glass-card flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Cpu className="w-4 h-4 text-[#7965FF]" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white">AI Document Forensics</h4>
                  <p className="text-[11px] text-slate-600 dark:text-text-secondary mt-0.5 leading-relaxed">
                    Thermal ELA compression heatmaps, copy-move clone detection, and OCR consistency checks.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl glass-card flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Database className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white">Cryptographic Audit Ledger</h4>
                  <p className="text-[11px] text-slate-600 dark:text-text-secondary mt-0.5 leading-relaxed">
                    Tamper-evident SHA-256 blockchain sealing every verification, override, and decision.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* System Status Footnote */}
          <div className="pt-6 border-t border-slate-200 dark:border-glass-border/60">
            <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-text-secondary">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${health ? 'bg-emerald-500 dark:bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                <span>{health ? 'Forensic Core Online' : 'Connecting to Core...'}</span>
              </div>
              <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500">v{health?.version || '1.0.0'}</span>
            </div>
          </div>
        </div>

        {/* Right Side / Mobile Full Form Container */}
        <div className="w-full lg:w-7/12 p-4 sm:p-8 md:p-10 flex flex-col justify-center relative min-w-0">
          {/* Mobile Top Brand Header */}
          <div className="lg:hidden flex items-center justify-center gap-2.5 mb-6">
            <TrustXLogo variant="compact" size="md" theme="auto" />
          </div>

          {/* Form Switcher */}
          <div className="w-full min-w-0">
            <AnimatePresence mode="wait">
              {viewMode === 'login' && (
                <LoginForm
                  key="login-form"
                  onSuccess={onAuthSuccess}
                  onNavigateToSignUp={() => setViewMode('signup')}
                  onNavigateToForgotPassword={() => setViewMode('forgot_password')}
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
      </motion.div>
    </div>
  );
};
