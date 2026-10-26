import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, Lock, User, Key, ArrowRight, CheckCircle2, AlertCircle, X } from 'lucide-react';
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
  const [email, setEmail] = useState('officer.chen@trustx.ai');
  const [password, setPassword] = useState('••••••••••••');
  const [selectedRole, setSelectedRole] = useState<UserProfile['role']>('Senior Trust Officer');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    setTimeout(() => {
      setIsLoading(false);
      onLoginSuccess({
        name: selectedRole === 'System Admin' ? 'Admin root' : 'Dr. Aria Chen',
        email: email,
        role: selectedRole,
        badgeId: 'AUTH-9921',
        department: 'Forensic Intelligence Division',
        lastLogin: 'Today at 05:30 AM'
      });
      onClose();
    }, 600);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xl overflow-hidden">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain glass-panel rounded-3xl border border-glass-border shadow-2xl p-5 sm:p-8 relative my-auto"
          >
            {/* Top Close Button */}
            <button
              onClick={onClose}
              className="absolute top-5 right-5 p-1.5 rounded-xl text-text-secondary hover:text-white glass-card"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Shield Logo with Ambient Glow */}
            <div className="flex flex-col items-center text-center mb-6">
              <div className="relative mb-3">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#1687FF] via-[#21D4FD] to-[#7965FF] p-0.5 shadow-[0_0_30px_rgba(33,212,253,0.4)] animate-pulse-slow">
                  <div className="w-full h-full rounded-[14px] bg-[#06101F] flex items-center justify-center">
                    <ShieldCheck className="w-8 h-8 text-[#21D4FD]" />
                  </div>
                </div>
              </div>

              <h2 className="text-xl font-extrabold text-white tracking-tight">TrustX AI</h2>
              <p className="text-xs text-text-secondary mt-0.5">
                AI-Based Digital Trust & Identity Protection System
              </p>
            </div>

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1">
                  Officer Credential Email
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2" />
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
                <label className="block text-xs font-semibold text-text-secondary mb-1">
                  Access Key / Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full pl-10 pr-3.5 py-2 text-xs rounded-xl glass-input focus:outline-none font-mono"
                  />
                </div>
              </div>

              {/* Role Selector */}
              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1">
                  Active Authorization Scope
                </label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input bg-[#06101F] text-white focus:outline-none"
                >
                  <option value="Senior Trust Officer">Senior Trust Officer</option>
                  <option value="Forensic Investigator">Forensic Investigator</option>
                  <option value="Compliance Auditor">Compliance Auditor</option>
                  <option value="System Admin">System Administrator</option>
                </select>
              </div>

              <div className="flex items-center justify-between text-[11px] text-text-secondary pt-1">
                <span className="hover:text-[#21D4FD] cursor-pointer">Forgot access key?</span>
                <span className="text-emerald-400 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  PKI Enclave Online
                </span>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-primary to-[#21D4FD] text-slate-950 font-extrabold text-xs shadow-md hover:brightness-110 disabled:opacity-50 transition-all flex items-center justify-center gap-2 mt-2"
              >
                <span>{isLoading ? 'Authenticating Enclave...' : 'Authenticate Officer Session'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-5 text-center text-[10px] text-slate-500 border-t border-glass-border/40 pt-3">
              Restricted Federal & Institutional Access • 256-bit Session Token Sealed
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
