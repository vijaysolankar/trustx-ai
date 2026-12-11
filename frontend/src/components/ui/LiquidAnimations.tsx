import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  AlertTriangle,
  Star,
  Download,
  PhoneCall,
  PhoneOff,
  Sparkles,
  ScanFace,
  X,
  Plus,
  ShieldCheck
} from 'lucide-react';

const SPRING_TRANSITION = { type: 'spring' as const, stiffness: 380, damping: 28 };

// ============================================================================
// A. OTP Fusion — Animated Verification Code Cells with Focus Glow & Success
// ============================================================================

interface OtpFusionInputProps {
  length?: number;
  value: string;
  onChange: (code: string) => void;
  verified?: boolean;
  label?: string;
  disabled?: boolean;
}

export const OtpFusionInput: React.FC<OtpFusionInputProps> = ({
  length = 6,
  value,
  onChange,
  verified = false,
  label = 'Verification Code',
  disabled = false
}) => {
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] || '');

  const updateAt = (idx: number, char: string) => {
    const clean = char.replace(/[^A-Za-z0-9]/g, '').slice(-1).toUpperCase();
    const arr = [...digits];
    arr[idx] = clean;
    const joined = arr.join('');
    onChange(joined);
    if (clean && idx < length - 1) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < length - 1) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData('text')
      .replace(/[^A-Za-z0-9]/g, '')
      .toUpperCase()
      .slice(0, length);
    if (pasted) {
      onChange(pasted);
      const nextIdx = Math.min(length - 1, pasted.length);
      inputRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div className="space-y-2" data-testid="otp-fusion-input">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-[var(--tx-text)]">{label}</span>
        <AnimatePresence>
          {verified && (
            <motion.span
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={SPRING_TRANSITION}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 dark:text-emerald-300"
            >
              <CheckCircle2 className="w-3 h-3" />
              Verified
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2" onPaste={handlePaste}>
        {digits.map((d, idx) => {
          const isFocused = focusedIdx === idx;
          return (
            <motion.div
              key={idx}
              animate={{
                scale: isFocused ? 1.06 : d ? 1.02 : 1
              }}
              transition={SPRING_TRANSITION}
              className="relative flex-1 min-w-0"
            >
              <input
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                type="text"
                inputMode="text"
                maxLength={1}
                disabled={disabled}
                value={d}
                aria-label={`${label} character ${idx + 1}`}
                onFocus={() => setFocusedIdx(idx)}
                onBlur={() => setFocusedIdx(null)}
                onChange={(e) => updateAt(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                className={`w-full h-10 sm:h-11 text-center font-mono text-sm sm:text-base font-extrabold rounded-xl glass-input transition-shadow ${
                  verified
                    ? 'border-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.28)]'
                    : isFocused
                    ? 'border-[var(--tx-cta)] shadow-[0_0_18px_rgba(124,58,237,0.35)]'
                    : ''
                }`}
              />
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// B. Liquid Tabs — Sliding Spring Indicator & Illuminated Active Tab
// ============================================================================

export interface LiquidTabOption<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

interface LiquidTabsProps<T extends string = string> {
  tabs: Array<LiquidTabOption<T>>;
  activeId: T;
  onChange: (id: T) => void;
  layoutId: string;
  className?: string;
}

export function LiquidTabs<T extends string = string>({
  tabs,
  activeId,
  onChange,
  layoutId,
  className = ''
}: LiquidTabsProps<T>) {
  return (
    <div
      role="tablist"
      className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl glass-panel border border-[var(--tx-border)] ${className}`.trim()}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`relative px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              isActive ? 'text-[var(--tx-cta-text)]' : 'text-[var(--tx-text)] hover:text-[var(--tx-cta)]'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_TRANSITION}
                className="absolute inset-0 rounded-xl bg-gradient-to-r from-[var(--tx-cta)] via-violet-500 to-cyan-500 shadow-[0_4px_16px_rgba(124,58,237,0.35)]"
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 font-mono">
                  {tab.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ============================================================================
// C. Floating Reaction Dock — Circular Action Dock with Particle Burst
// ============================================================================

export interface FloatingDockAction {
  id: string;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}

interface FloatingReactionDockProps {
  actions: FloatingDockAction[];
}

export const FloatingReactionDock: React.FC<FloatingReactionDockProps> = ({ actions }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [burstKey, setBurstKey] = useState<string | null>(null);

  const handleAction = (act: FloatingDockAction) => {
    setBurstKey(`${act.id}-${Date.now()}`);
    setTimeout(() => setBurstKey(null), 450);
    act.onClick();
    setIsOpen(false);
  };

  return (
    <div
      className="fixed bottom-24 right-4 md:bottom-6 md:right-6 z-40 flex flex-col items-end gap-2.5 pointer-events-none no-print"
      data-testid="floating-reaction-dock"
    >
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.9 }}
            transition={SPRING_TRANSITION}
            className="pointer-events-auto flex flex-col items-end gap-2"
          >
            {actions.map((act, idx) => (
              <motion.button
                key={act.id}
                type="button"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                transition={{ ...SPRING_TRANSITION, delay: idx * 0.03 }}
                whileHover={{ scale: 1.07 }}
                whileTap={{ scale: 0.93 }}
                onClick={() => handleAction(act)}
                aria-label={act.label}
                className="group relative flex items-center gap-2 pl-3 pr-2.5 py-2 rounded-full glass-panel border border-[var(--tx-border-strong)] shadow-xl text-xs font-bold text-[var(--tx-text)] cursor-pointer"
              >
                <span className="whitespace-nowrap">{act.label}</span>
                <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[var(--tx-cta)] to-cyan-500 text-white flex items-center justify-center shadow-md">
                  {act.icon}
                </span>
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative pointer-events-auto">
        <AnimatePresence>
          {burstKey && (
            <motion.span
              key={burstKey}
              initial={{ scale: 0.7, opacity: 0.9 }}
              animate={{ scale: 2.1, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.42, ease: 'easeOut' }}
              className="absolute inset-0 rounded-full bg-gradient-to-tr from-cyan-400 via-violet-500 to-pink-400 pointer-events-none"
            />
          )}
        </AnimatePresence>

        <motion.button
          type="button"
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-label="Toggle quick actions dock"
          className="relative w-12 h-12 rounded-full bg-gradient-to-br from-[var(--tx-cta)] via-violet-500 to-cyan-500 text-white border border-white/30 shadow-[0_10px_28px_rgba(124,58,237,0.45)] flex items-center justify-center cursor-pointer"
        >
          <motion.span
            animate={{ rotate: isOpen ? 45 : 0 }}
            transition={SPRING_TRANSITION}
            className="flex items-center justify-center"
          >
            {isOpen ? <Plus className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
          </motion.span>
        </motion.button>
      </div>
    </div>
  );
};

// ============================================================================
// D. Face ID Unlock & Scanning Frame — Glowing Corners, Scan Line & Arc Progress
// ============================================================================

interface FaceIdScanFrameProps {
  status: 'idle' | 'scanning' | 'success' | 'failure';
  progress?: number;
  label?: string;
  children: React.ReactNode;
  className?: string;
}

export const FaceIdScanFrame: React.FC<FaceIdScanFrameProps> = ({
  status,
  progress = 0,
  label,
  children,
  className = ''
}) => {
  const cornerColor =
    status === 'success'
      ? 'border-emerald-400'
      : status === 'failure'
      ? 'border-rose-400'
      : 'border-cyan-400';

  const clampedPct = Math.min(100, Math.max(0, progress));
  const ringCircumference = 2 * Math.PI * 16;
  const strokeOffset = ringCircumference * (1 - clampedPct / 100);

  return (
    <div
      data-testid="faceid-scan-frame"
      data-scan-status={status}
      className={`relative rounded-2xl overflow-hidden border border-[var(--tx-border)] bg-[var(--tx-bg)] ${className}`.trim()}
    >
      {children}

      {/* Glowing Corner Indicators */}
      <span className={`pointer-events-none absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 rounded-tl-md ${cornerColor} transition-colors`} />
      <span className={`pointer-events-none absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 rounded-tr-md ${cornerColor} transition-colors`} />
      <span className={`pointer-events-none absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 rounded-bl-md ${cornerColor} transition-colors`} />
      <span className={`pointer-events-none absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 rounded-br-md ${cornerColor} transition-colors`} />

      {/* Moving Scanning Line during active scanning */}
      {status === 'scanning' && <div className="tx-scan-line" aria-hidden="true" />}

      {/* Status Overlay Pill + Circular Progress */}
      {(status !== 'idle' || label) && (
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl glass-panel border border-[var(--tx-border)] text-[11px] font-bold">
          <div className="flex items-center gap-1.5 min-w-0">
            {status === 'scanning' && (
              <svg className="w-5 h-5 -rotate-90 shrink-0" viewBox="0 0 40 40" aria-hidden="true">
                <circle cx="20" cy="20" r="16" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3.5" fill="none" />
                <circle
                  cx="20"
                  cy="20"
                  r="16"
                  stroke="#38BDF8"
                  strokeWidth="3.5"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={strokeOffset}
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
            )}
            {status === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
            {status === 'failure' && <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />}
            {status === 'idle' && <ScanFace className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />}
            <span className="truncate text-[var(--tx-text)]">
              {label ||
                (status === 'scanning'
                  ? `Scanning (${Math.round(clampedPct)}%)`
                  : status === 'success'
                  ? 'Biometric / Scan Verified'
                  : status === 'failure'
                  ? 'Verification Anomaly'
                  : 'Ready to Scan')}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// E. Liquid Rating — Interactive Animated Star Rating with Bounce & Glow
// ============================================================================

interface LiquidRatingProps {
  value: number;
  onChange: (rating: number) => void;
  label?: string;
  max?: number;
}

export const LiquidRating: React.FC<LiquidRatingProps> = ({
  value,
  onChange,
  label = 'AI Clarity & Evidence Confidence Rating',
  max = 5
}) => {
  const [hovered, setHovered] = useState<number | null>(null);
  const displayVal = hovered ?? value;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2" data-testid="liquid-rating">
      <span className="text-[11px] font-bold text-[var(--tx-text)]">{label}</span>
      <div className="flex items-center gap-1" role="radiogroup" aria-label={label}>
        {Array.from({ length: max }, (_, idx) => {
          const star = idx + 1;
          const active = star <= displayVal;
          return (
            <motion.button
              key={star}
              type="button"
              whileHover={{ scale: 1.18 }}
              whileTap={{ scale: 0.9 }}
              animate={star === value ? { scale: [1, 1.24, 1] } : { scale: 1 }}
              transition={SPRING_TRANSITION}
              onMouseEnter={() => setHovered(star)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => onChange(star)}
              aria-label={`Rate ${star} of ${max} stars`}
              aria-checked={value === star}
              className={`p-1 rounded-lg cursor-pointer transition-colors ${
                active
                  ? 'text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.55)]'
                  : 'text-[var(--tx-muted)] opacity-50 hover:opacity-80'
              }`}
            >
              <Star className={`w-4 h-4 ${active ? 'fill-amber-400' : ''}`} />
            </motion.button>
          );
        })}
        {value > 0 && (
          <span className="ml-1 text-[10px] font-mono font-bold text-[var(--tx-muted)]">
            {value}/{max}
          </span>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// F. Split Confirm — Two-Action Liquid Glass Confirmation Dialog
// ============================================================================

interface SplitConfirmModalProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  description: string;
  cancelLabel?: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
  danger?: boolean;
}

export const SplitConfirmModal: React.FC<SplitConfirmModalProps> = ({
  isOpen,
  title,
  subtitle = 'TrustX AI Confirmation',
  description,
  cancelLabel = 'Cancel',
  confirmLabel = 'Confirm',
  onCancel,
  onConfirm,
  danger = true
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md overflow-hidden"
          data-testid="split-confirm-modal"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
            className="absolute inset-0"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 12 }}
            transition={SPRING_TRANSITION}
            className="w-full max-w-sm glass-panel rounded-3xl border-2 border-[var(--tx-border)] shadow-2xl p-5 sm:p-6 relative z-10 overflow-hidden"
          >
            <button
              type="button"
              onClick={onCancel}
              className="absolute top-4 right-4 p-1.5 rounded-xl text-[var(--tx-text)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] cursor-pointer"
              aria-label="Close confirmation dialog"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 pb-3 border-b border-[var(--tx-border)]">
              <div
                className={`w-10 h-10 rounded-2xl border border-[var(--tx-border)] flex items-center justify-center shrink-0 ${
                  danger
                    ? 'bg-[var(--tx-warning)] text-[var(--tx-warning-text)]'
                    : 'bg-[var(--tx-highlight)] text-[var(--tx-cta)]'
                }`}
              >
                {danger ? <AlertTriangle className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
              </div>
              <div className="min-w-0 pr-6">
                <h3 className="text-sm font-extrabold text-[var(--tx-text)] tracking-tight truncate">
                  {title}
                </h3>
                <span className="text-[10px] font-mono font-bold text-[var(--tx-muted)] block truncate">
                  {subtitle}
                </span>
              </div>
            </div>

            <p className="text-xs text-[var(--tx-text)] mt-3 leading-relaxed">{description}</p>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={onCancel}
                className="py-2.5 px-3 rounded-xl tx-neumorphic-btn text-xs font-bold text-[var(--tx-text)] text-center cursor-pointer"
              >
                {cancelLabel}
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={onConfirm}
                className="py-2.5 px-3 rounded-xl tx-btn-primary text-xs font-bold text-center cursor-pointer"
              >
                {confirmLabel}
              </motion.button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

// ============================================================================
// G. Live Download — Animated Progress Bar, % Counter & Completion Checkmark
// ============================================================================

interface LiveDownloadButtonProps {
  label: string;
  onDownload: () => Promise<void> | void;
  className?: string;
}

export const LiveDownloadButton: React.FC<LiveDownloadButtonProps> = ({
  label,
  onDownload,
  className = ''
}) => {
  const [state, setState] = useState<'idle' | 'downloading' | 'done'>('idle');
  const [pct, setPct] = useState(0);

  const handleClick = async () => {
    if (state === 'downloading') return;
    setState('downloading');
    setPct(25);
    try {
      await Promise.resolve(onDownload());
      setPct(100);
      setState('done');
      setTimeout(() => {
        setState('idle');
        setPct(0);
      }, 2200);
    } catch {
      setState('idle');
      setPct(0);
    }
  };

  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      onClick={handleClick}
      className={`relative overflow-hidden px-3.5 py-2 rounded-xl tx-neumorphic-btn text-xs font-bold text-[var(--tx-text)] flex items-center justify-center gap-1.5 cursor-pointer ${className}`.trim()}
      data-testid="live-download-btn"
    >
      {state === 'downloading' && (
        <motion.span
          initial={{ width: '0%' }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.25 }}
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-cyan-500/25 to-violet-500/25 pointer-events-none"
        />
      )}
      <span className="relative z-10 flex items-center gap-1.5">
        {state === 'done' ? (
          <>
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Saved 100%</span>
          </>
        ) : state === 'downloading' ? (
          <>
            <Download className="w-4 h-4 text-[var(--tx-cta)] animate-bounce shrink-0" />
            <span>{pct}%</span>
          </>
        ) : (
          <>
            <Download className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
            <span>{label}</span>
          </>
        )}
      </span>
    </motion.button>
  );
};

// ============================================================================
// H. Dynamic Call — Pulsing Connection Indicator & Interactive Session Control
// ============================================================================

interface DynamicCallBadgeProps {
  connected: boolean;
  label?: string;
}

export const DynamicCallBadge: React.FC<DynamicCallBadgeProps> = ({
  connected,
  label = 'Analyst Link'
}) => {
  const [inSession, setInSession] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!inSession) {
      setElapsedSec(0);
      return;
    }
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [inSession]);

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');

  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.96 }}
      onClick={() => setInSession((v) => !v)}
      data-testid="dynamic-call-control"
      title={inSession ? 'End live analyst verification channel' : 'Open live analyst verification channel'}
      className={`h-9 px-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-2 cursor-pointer transition-colors ${
        inSession
          ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border-[var(--tx-border-strong)] shadow-md'
          : 'bg-[var(--tx-bg)] text-[var(--tx-text)] border-[var(--tx-border)] hover:bg-[var(--tx-highlight)]'
      }`}
    >
      <span className="relative flex h-2.5 w-2.5 shrink-0">
        {(connected || inSession) && (
          <span
            className={`tx-pulse-ring absolute inline-flex h-full w-full rounded-full ${
              inSession ? 'bg-emerald-300' : 'bg-cyan-400'
            }`}
          />
        )}
        <span
          className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
            inSession ? 'bg-emerald-400' : connected ? 'bg-cyan-400' : 'bg-amber-400'
          }`}
        />
      </span>
      <span className="whitespace-nowrap hidden 2xl:inline">
        {inSession ? `Live ${mins}:${secs}` : label}
      </span>
      {inSession ? <PhoneOff className="w-3.5 h-3.5 shrink-0" /> : <PhoneCall className="w-3.5 h-3.5 shrink-0" />}
    </motion.button>
  );
};
