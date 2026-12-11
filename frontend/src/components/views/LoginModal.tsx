import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, Lock, User, ArrowRight, CheckCircle2, AlertCircle, X, Eye, EyeOff } from 'lucide-react';
import { loginUser } from '../../api';
import { UserProfile } from '../../types';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (profile: UserProfile) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserProfile['role']>('Senior Trust Officer');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter your email address and password.');
      return;
    }

    setIsLoading(true);
    try {
      const auth = await loginUser(email.trim(), password, true);
      onLoginSuccess({
        name: auth.user.full_name,
        email: auth.user.email,
        role: (auth.user.role as UserProfile['role']) || selectedRole,
        badgeId: auth.user.badge_id || 'TRUSTX-USR',
        department: auth.user.department || 'Digital Trust Intelligence',
        lastLogin: 'Active now'
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Officer authentication"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xl overflow-hidden"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain glass-panel rounded-3xl border-2 border-[var(--tx-border)] shadow-2xl p-5 sm:p-8 relative my-auto"
          >
            <button
              onClick={onClose}
              className="absolute top-5 right-5 p-1.5 rounded-xl text-[var(--tx-text)] bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)]"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col items-center text-center mb-6">
              <div className="w-16 h-16 rounded-2xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border-2 border-[var(--tx-border)] flex items-center justify-center mb-3 shadow-md">
                <ShieldCheck className="w-8 h-8" />
              </div>

              <h2 className="text-xl font-extrabold text-[var(--tx-text)] tracking-tight">TrustX AI</h2>
              <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                AI-Based Digital Trust &amp; Identity Protection System
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-[var(--tx-bg)] border-2 border-[var(--tx-cta)] text-[var(--tx-text)] text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[var(--tx-cta)]" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[var(--tx-text)] mb-1">
                  Officer Credential Email
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[var(--tx-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full pl-10 pr-3.5 py-2 text-xs rounded-xl glass-input focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--tx-text)] mb-1">
                  Access Key / Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--tx-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    className="w-full pl-10 pr-10 py-2 text-xs rounded-xl glass-input focus:outline-none font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--tx-muted)] hover:text-[var(--tx-text)] cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--tx-text)] mb-1">
                  Active Authorization Scope
                </label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input focus:outline-none"
                >
                  <option value="Senior Trust Officer">Senior Trust Officer</option>
                  <option value="Forensic Investigator">Forensic Investigator</option>
                  <option value="Compliance Auditor">Compliance Auditor</option>
                  <option value="Analyst">Trust &amp; Fraud Analyst</option>
                </select>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[var(--tx-muted)] pt-1">
                <span className="hover:text-[var(--tx-cta)] cursor-pointer font-semibold">Forgot access key?</span>
                <span className="text-[var(--tx-text)] font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-[var(--tx-cta)]" />
                  PKI Enclave Online
                </span>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 rounded-xl tx-btn-primary text-xs shadow-md disabled:opacity-50 flex items-center justify-center gap-2 mt-2 cursor-pointer"
              >
                <span>{isLoading ? 'Authenticating Enclave...' : 'Authenticate Officer Session'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-5 text-center text-[10px] text-[var(--tx-muted)] border-t border-[var(--tx-border)] pt-3">
              Restricted Federal &amp; Institutional Access • 256-bit Session Token Sealed
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
