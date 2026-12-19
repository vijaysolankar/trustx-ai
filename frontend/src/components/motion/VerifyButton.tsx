import React, { useEffect, useId } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, ShieldCheck, Loader2 } from 'lucide-react';
import {
  LIQUID_FLAT_SURFACE,
  LIQUID_GLASS_SURFACE,
  LIQUID_GOO_FILTER_ID,
  LIQUID_SPRING,
  MotionControlState,
  triggerHapticFeedback,
  useLiquidMotionEnv,
} from './LiquidGlass';

export interface VerifyButtonProps {
  /** Controlled button lifecycle state. */
  state: MotionControlState;
  /** Click handler invoked on idle/error states when enabled. */
  onClick?: () => void;
  /** Label shown in idle/disabled state. */
  idleLabel?: string;
  /** Label shown during loading fusion state. */
  loadingLabel?: string;
  /** Label shown upon verified success. */
  successLabel?: string;
  /** Error message shown alongside shake/error pill state. */
  errorMessage?: string;
  /** Optional button type. */
  type?: 'button' | 'submit';
  /** Optional extra classes. */
  className?: string;
  /** Test identifier. */
  'data-testid'?: string;
}

/**
 * Pill verification button inspired by tile-fusion springs:
 * idle pill -> merging glass tiles while loading -> green Verified capsule or red shake on error.
 */
export const VerifyButton: React.FC<VerifyButtonProps> = ({
  state,
  onClick,
  idleLabel = 'Submit Verification',
  loadingLabel = 'Verifying...',
  successLabel = 'Verified',
  errorMessage = 'Verification check failed. Please review and retry.',
  type = 'button',
  className = '',
  'data-testid': testId = 'verify-button',
}) => {
  const lockId = useId();
  const { reducedMotion, svgFilterSupported, tabVisible, hapticsEnabled, acquireGooey, releaseGooey } =
    useLiquidMotionEnv();

  const isDisabled = state === 'disabled' || state === 'loading';
  const useGoo = !reducedMotion && svgFilterSupported && tabVisible && state === 'loading';

  useEffect(() => {
    if (useGoo) {
      acquireGooey(lockId);
      return () => releaseGooey(lockId);
    }
    releaseGooey(lockId);
  }, [useGoo, lockId, acquireGooey, releaseGooey]);

  useEffect(() => {
    if (state === 'success') {
      void triggerHapticFeedback(hapticsEnabled);
    }
  }, [state, hapticsEnabled]);

  const flatFallback = reducedMotion || !svgFilterSupported;

  const toneClasses =
    state === 'success'
      ? 'bg-emerald-600 text-white border-emerald-400/60 shadow-[0_8px_24px_rgba(16,185,129,0.28)]'
      : state === 'error'
      ? 'bg-red-600 text-white border-red-400/60 shadow-[0_8px_24px_rgba(239,68,68,0.24)]'
      : state === 'disabled'
      ? 'opacity-55 cursor-not-allowed ' + (flatFallback ? LIQUID_FLAT_SURFACE : LIQUID_GLASS_SURFACE)
      : 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border-[var(--tx-border-strong)] shadow-[0_8px_24px_rgba(124,58,237,0.3)]';

  const statusText =
    state === 'loading'
      ? loadingLabel
      : state === 'success'
      ? successLabel
      : state === 'error'
      ? errorMessage
      : idleLabel;

  return (
    <div className="inline-flex flex-col items-stretch sm:items-end gap-1.5">
      <motion.button
        type={type}
        data-testid={testId}
        data-state={state}
        data-fallback={flatFallback ? 'flat' : 'glass'}
        disabled={isDisabled}
        onClick={onClick}
        aria-busy={state === 'loading'}
        animate={
          reducedMotion || !tabVisible
            ? undefined
            : state === 'error'
            ? { x: [0, -6, 6, -4, 4, 0] }
            : state === 'success'
            ? { scale: 1 }
            : { x: 0, scale: 1 }
        }
        transition={state === 'error' ? { type: 'tween', duration: 0.34 } : LIQUID_SPRING}
        whileTap={reducedMotion || isDisabled ? undefined : { scale: 0.97 }}
        className={`relative min-h-[44px] px-5 py-2.5 rounded-full font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--tx-cta)] cursor-pointer disabled:cursor-not-allowed ${toneClasses} ${className}`}
      >
        {state === 'loading' && (
          <span
            aria-hidden="true"
            style={useGoo ? { filter: `url(#${LIQUID_GOO_FILTER_ID})` } : undefined}
            className="inline-flex items-center gap-1"
          >
            {flatFallback || !tabVisible ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              [0, 1, 2].map((idx) => (
                <motion.span
                  key={idx}
                  className="w-2 h-2 rounded-full bg-current"
                  animate={{ x: idx === 0 ? [0, 5, 0] : idx === 2 ? [0, -5, 0] : [0, 0, 0], scale: [0.85, 1.15, 0.85] }}
                  transition={{ repeat: Infinity, duration: 0.9, delay: idx * 0.12 }}
                />
              ))
            )}
          </span>
        )}
        {state === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />}
        {state === 'error' && <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />}
        {(state === 'idle' || state === 'disabled') && (
          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
        <span>{state === 'error' ? 'Retry Verification' : statusText}</span>
      </motion.button>

      <div aria-live="polite" className="text-[11px] font-semibold min-h-[1rem]">
        {state === 'error' && <span className="text-red-500 dark:text-red-400">{errorMessage}</span>}
        {state === 'success' && <span className="sr-only">{successLabel}</span>}
        {state === 'loading' && <span className="sr-only">{loadingLabel}</span>}
      </div>
    </div>
  );
};
