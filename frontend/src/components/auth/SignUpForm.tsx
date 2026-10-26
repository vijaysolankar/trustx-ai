import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { User, Mail, Lock, Eye, EyeOff, UserPlus, AlertCircle } from 'lucide-react';
import { registerUser } from '../../api';
import { AuthUser } from '../../types';

interface SignUpFormProps {
  onSuccess: (user: AuthUser) => void;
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
  const [role, setRole] = useState('Senior Trust Officer');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Password strength calculations
  const hasMinLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  const strengthScore = [hasMinLength, hasUpper, hasNumber, hasSpecial].filter(Boolean).length;
  const strengthLabels = ['Weak', 'Moderate', 'Good', 'Strong'];
  const strengthColors = ['bg-rose-500', 'bg-amber-500', 'bg-blue-500', 'bg-emerald-500'];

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
      onSuccess(response.user);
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
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Create Officer Account
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-text-secondary mt-1">
          Register your credentials for authorized identity verification & audit access.
        </p>
      </div>

      {error && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2.5"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 dark:text-rose-400 mt-0.5" />
          <span className="break-words">{error}</span>
        </motion.div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Full Name */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-text-secondary mb-1" htmlFor="signup-name">
            Full Name & Officer Designation
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 dark:text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="signup-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Inspector Sarah Connor"
              required
              className="w-full pl-10 pr-3.5 py-2 text-xs sm:text-sm rounded-xl glass-input placeholder-slate-400 dark:placeholder-slate-500 text-slate-900 dark:text-white focus:outline-none"
            />
          </div>
        </div>

        {/* Email Field */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-text-secondary mb-1" htmlFor="signup-email">
            Official Organization Email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 dark:text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="signup-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="sarah.connor@agency.gov"
              required
              autoComplete="email"
              className="w-full pl-10 pr-3.5 py-2 text-xs sm:text-sm rounded-xl glass-input placeholder-slate-400 dark:placeholder-slate-500 text-slate-900 dark:text-white focus:outline-none"
            />
          </div>
        </div>

        {/* Role Select */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-text-secondary mb-1" htmlFor="signup-role">
            Assigned Operational Role
          </label>
          <select
            id="signup-role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl glass-input text-slate-900 dark:text-white focus:outline-none bg-white dark:bg-[#06101F]"
          >
            <option value="Senior Trust Officer">Senior Trust Officer</option>
            <option value="Forensic Investigator">Forensic Investigator</option>
            <option value="Compliance Auditor">Compliance Auditor</option>
            <option value="System Administrator">System Administrator</option>
          </select>
        </div>

        {/* Password */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-text-secondary mb-1" htmlFor="signup-password">
            Secure Passcode
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 dark:text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              required
              autoComplete="new-password"
              className="w-full pl-10 pr-10 py-2 text-xs sm:text-sm rounded-xl glass-input placeholder-slate-400 dark:placeholder-slate-500 text-slate-900 dark:text-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-text-secondary hover:text-slate-800 dark:hover:text-white transition-colors p-1"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {/* Password Strength Indicator */}
          {password.length > 0 && (
            <div className="mt-1.5 space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-slate-500 dark:text-text-secondary">Security Strength:</span>
                <span className={`font-semibold ${strengthScore >= 3 ? 'text-emerald-500 dark:text-emerald-400' : 'text-amber-500 dark:text-amber-400'}`}>
                  {strengthLabels[strengthScore - 1] || 'Too Weak'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1 h-1">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={`rounded-full transition-colors ${
                      strengthScore >= step ? strengthColors[strengthScore - 1] : 'bg-slate-200 dark:bg-slate-800'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Confirm Password */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-text-secondary mb-1" htmlFor="signup-confirm-password">
            Confirm Security Passcode
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 dark:text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="signup-confirm-password"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter passcode"
              required
              autoComplete="new-password"
              className="w-full pl-10 pr-3.5 py-2 text-xs sm:text-sm rounded-xl glass-input placeholder-slate-400 dark:placeholder-slate-500 text-slate-900 dark:text-white focus:outline-none"
            />
          </div>
        </div>

        {/* Terms Checkbox */}
        <div className="pt-1">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-glass-border text-[#1687FF] focus:ring-0 cursor-pointer accent-[#1687FF]"
              required
            />
            <span className="text-[11px] text-slate-600 dark:text-text-secondary leading-tight">
              I certify authorization to handle confidential identity verification assets and agree to the{' '}
              <span className="text-[#1687FF] dark:text-[#21D4FD] font-medium">TrustX Forensic Governance & Security Policy</span>.
            </span>
          </label>
        </div>

        {/* Submit Button */}
        <motion.button
          type="submit"
          disabled={loading}
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
          className="w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm text-slate-950 bg-gradient-to-r from-[#21D4FD] to-[#1687FF] hover:opacity-95 shadow-[0_0_20px_rgba(33,212,253,0.35)] transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer mt-2"
        >
          {loading ? (
            <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <UserPlus className="w-4 h-4" />
              <span>Register Account & Sign In</span>
            </>
          )}
        </motion.button>
      </form>

      {/* Switch to Login */}
      <div className="mt-5 text-center text-xs text-slate-600 dark:text-text-secondary">
        <span>Already have an officer account? </span>
        <button
          type="button"
          onClick={onNavigateToLogin}
          className="text-[#1687FF] dark:text-[#21D4FD] hover:underline font-semibold"
        >
          Sign In
        </button>
      </div>
    </motion.div>
  );
};
export default SignUpForm;
