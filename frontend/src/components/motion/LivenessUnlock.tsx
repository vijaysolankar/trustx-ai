import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { ScanFace, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import {
  LIQUID_FLAT_SURFACE,
  LIQUID_GLASS_SURFACE,
  LIQUID_SPRING,
  MotionControlState,
  triggerHapticFeedback,
  useLiquidMotionEnv,
} from './LiquidGlass';

export interface LivenessUnlockProps {
  /** Controlled liveness state driven by real backend or capture validation. */
  state: MotionControlState;
  /** Optional selfie preview image URL or live video node. */
  previewUrl?: string | null;
  /** Guidance or real backend liveness detail text. */
  statusMessage?: string;
  /** Callback to retry selfie capture / check when state is error. */
  onRetry?: () => void;
  /** Test identifier. */
  'data-testid'?: string;
}

/**
 * Face-frame liveness indicator: laser sweep while scanning, then morphs into
 * "Liveness check passed" or "Try again" with text guidance (never fakes a pass).
 */
export const LivenessUnlock: React.FC<LivenessUnlockProps> = ({
  state,
  previewUrl,
  statusMessage,
  onRetry,
  'data-testid': testId = 'liveness-unlock',
}) => {
  const { reducedMotion, svgFilterSupported, tabVisible, hapticsEnabled } = useLiquidMotionEnv();
  const flatFallback = reducedMotion || !svgFilterSupported;

  useEffect(() => {
    if (state === 'success') {
      void triggerHapticFeedback(hapticsEnabled);
    }
  }, [state, hapticsEnabled]);

  const badgeText =
    state === 'loading'
      ? 'Scanning passive liveness...'
      : state === 'success'
      ? 'Liveness check passed'
      : state === 'error'
      ? 'Try again'
      : state === 'disabled'
      ? 'Liveness check unavailable'
      : 'Ready for selfie liveness check';

  const pillClasses =
    state === 'success'
      ? 'bg-emerald-600 text-white border-emerald-400/60'
      : state === 'error'
      ? 'bg-red-600 text-white border-red-400/60'
      : flatFallback
      ? LIQUID_FLAT_SURFACE
      : LIQUID_GLASS_SURFACE;

  return (
    <div
      data-testid={testId}
      data-state={state}
      data-fallback={flatFallback ? 'flat' : 'glass'}
      className="space-y-3"
    >
      <div className="relative rounded-2xl overflow-hidden border border-[var(--tx-border-strong)] bg-slate-950/85 aspect-[4/3] flex items-center justify-center">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Captured portrait for liveness verification"
            className="w-full h-full object-contain"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-slate-300 p-4 text-center">
            <ScanFace className="w-10 h-10 text-[var(--tx-cta)]" aria-hidden="true" />
            <span className="text-xs font-semibold">Center your face inside the frame</span>
          </div>
        )}

        {/* Corner framing brackets */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-4 rounded-xl border border-dashed border-white/35"
        />

        {/* Laser scan sweep during real loading state */}
        {state === 'loading' && !reducedMotion && tabVisible && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-4 h-0.5 bg-gradient-to-r from-transparent via-cyan-300 to-transparent shadow-[0_0_12px_rgba(34,211,238,0.85)]"
            animate={{ y: [-60, 60, -60] }}
            transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <motion.div
          layout={!reducedMotion}
          transition={LIQUID_SPRING}
          role="status"
          aria-live="polite"
          className={`min-h-[44px] px-4 py-2 rounded-full border text-xs font-bold inline-flex items-center gap-2 ${pillClasses}`}
        >
          {state === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />}
          {state === 'error' && <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />}
          {state === 'loading' && <RefreshCw className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
          {(state === 'idle' || state === 'disabled') && (
            <ScanFace className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{badgeText}</span>
        </motion.div>

        {state === 'error' && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[44px] px-4 py-2 rounded-full border border-[var(--tx-border-strong)] bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tx-cta)]"
          >
            Retake Selfie
          </button>
        )}
      </div>

      {statusMessage && (
        <p className="text-[11px] text-[var(--tx-muted)]" aria-live="polite">
          {statusMessage}
        </p>
      )}
    </div>
  );
};
