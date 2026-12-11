import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Layers, Cpu, Database } from 'lucide-react';
import { LoginForm, PortalRole } from './LoginForm';
import { SignUpForm } from './SignUpForm';
import { ForgotPasswordForm } from './ForgotPasswordForm';
import { ResetPasswordForm } from './ResetPasswordForm';
import { TrustXLogo } from '../ui/TrustXLogo';
import { ThemeToggle } from '../ui/ThemeToggle';
import { AmbientBackground } from '../ui/AmbientBackground';
import { AuthUser, HealthInfo } from '../../types';

interface AuthContainerProps {
  onAuthSuccess: (user: AuthUser, portalRole?: PortalRole) => void;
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
    <div className="h-[100dvh] w-full flex flex-col items-center p-3 sm:p-6 md:p-10 relative overflow-y-auto overflow-x-hidden bg-transparent text-[var(--tx-text)] transition-colors duration-200">
      {/* Colorful Blurred Aurora Mesh Ambient Backdrop */}
      <AmbientBackground contained={true} />

      {/* Top Header Bar: Theme Switcher Accessible to Unauthenticated Users */}
      <div className="w-full max-w-5xl flex items-center justify-between pb-3 sm:pb-4 relative z-20 shrink-0">
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-block text-[11px] font-mono font-bold text-[var(--tx-muted)]">
            TrustX AI Forensic Gateway
          </span>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle variant="segmented" size="sm" />
        </div>
      </div>

      {/* Main Container Card */}
      <motion.div
        initial={{ opacity: 1, scale: 0.98, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-5xl my-auto rounded-3xl glass-panel border border-[var(--glass-border)] shadow-2xl overflow-hidden flex flex-col lg:flex-row relative z-10 shrink-0"
      >
        {/* Left Side Showcase (Desktop Split — Translucent Deep Navy Contrast Surface) */}
        <div className="hidden lg:flex lg:w-5/12 glass-navy p-8 flex-col justify-between border-r border-[var(--glass-border)] relative overflow-hidden">
          <div className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-cyan-400/15 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-purple-500/20 blur-3xl" aria-hidden="true" />

          <div className="relative z-10 space-y-5">
            <div>
              <TrustXLogo variant="full" size="lg" theme="auto" showTagline={true} />
              <h1 className="mt-5 text-xl font-extrabold tracking-tight text-white leading-snug">
                AI-Powered Digital Verification &amp; Identity Security
              </h1>
              <p className="mt-1.5 text-xs text-indigo-100/80 leading-relaxed">
                Real-time document forensics, multi-language OCR intelligence, biometric liveness scoring, and tamper-evident audit trails.
              </p>
            </div>

            {/* Abstract AI / Security Shield Visual */}
            <div className="rounded-2xl bg-white/5 border border-white/15 p-3.5 backdrop-blur-md flex items-center gap-3.5">
              <svg viewBox="0 0 80 80" className="w-16 h-16 shrink-0" aria-hidden="true">
                <defs>
                  <linearGradient id="txAuthShieldGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#38BDF8" />
                    <stop offset="55%" stopColor="#818CF8" />
                    <stop offset="100%" stopColor="#EC4899" />
                  </linearGradient>
                </defs>
                <circle cx="40" cy="40" r="34" fill="none" stroke="url(#txAuthShieldGrad)" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 4" />
                <path
                  d="M40 12 L62 21 V40 C62 54.5 52.5 64 40 69 C27.5 64 18 54.5 18 40 V21 L40 12 Z"
                  fill="url(#txAuthShieldGrad)"
                  fillOpacity="0.18"
                  stroke="url(#txAuthShieldGrad)"
                  strokeWidth="2.2"
                />
                <circle cx="40" cy="36" r="6" fill="#38BDF8" />
                <circle cx="29" cy="48" r="2.5" fill="#C084FC" />
                <circle cx="51" cy="48" r="2.5" fill="#F472B6" />
                <path d="M40 36 L29 48 M40 36 L51 48 M29 48 L51 48" stroke="#E0E7FF" strokeOpacity="0.7" strokeWidth="1.4" />
              </svg>
              <div className="text-[11px] text-indigo-100/90 space-y-1">
                <div className="font-bold text-white flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Zero-Trust Enclave Protection
                </div>
                <p className="text-[11px] text-indigo-200/80 leading-snug">
                  End-to-end authenticated access via Firebase Auth &amp; real-time user-scoped encryption rules.
                </p>
              </div>
            </div>

            {/* Three Short Trust / Value Statements */}
            <div className="space-y-3">
              <div className="p-3 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-sky-400/20 border border-sky-300/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Layers className="w-4 h-4 text-sky-200" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">Multi-Modal Fusion Engine</h4>
                  <p className="text-[11px] text-indigo-100/80 mt-0.5 leading-relaxed">
                    Synthesizes document forensics, biometric liveness, and contextual telemetry.
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-purple-400/20 border border-purple-300/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Cpu className="w-4 h-4 text-purple-200" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">Real OCR &amp; Document Intelligence</h4>
                  <p className="text-[11px] text-indigo-100/80 mt-0.5 leading-relaxed">
                    Multi-page PDF extraction, ELA compression heatmaps, and structured entity understanding.
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-pink-400/20 border border-pink-300/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Database className="w-4 h-4 text-pink-200" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">Cryptographic Audit Ledger</h4>
                  <p className="text-[11px] text-indigo-100/80 mt-0.5 leading-relaxed">
                    Tamper-evident SHA-256 ledger sealing every verification and compliance decision.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-5 mt-5 border-t border-white/15 relative z-10">
            <div className="flex items-center justify-between text-[11px] text-indigo-100/80">
              <div className="flex items-center gap-2 font-semibold">
                <span className={`w-2 h-2 rounded-full ${health ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                <span>{health ? 'Forensic Core Online' : 'Standalone Real-Time Mode'}</span>
              </div>
              <span className="font-mono text-[10px] font-bold">v{health?.version || '1.0.0'}</span>
            </div>
          </div>
        </div>

        {/* Right Side / Mobile Full Form Container */}
        <div className="w-full lg:w-7/12 p-4 sm:p-8 md:p-10 flex flex-col justify-center relative min-w-0 bg-transparent">
          <div className="lg:hidden flex items-center justify-center gap-2.5 mb-6">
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
