import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, Loader2, ArrowUpRight, Sparkles } from 'lucide-react';
import {
  LIQUID_FLAT_SURFACE,
  LIQUID_GLASS_SURFACE,
  LIQUID_SPRING,
  MotionControlState,
  triggerHapticFeedback,
  useLiquidMotionEnv,
} from './LiquidGlass';

export interface StatusIslandProps {
  /** Controlled job lifecycle state. */
  state: MotionControlState;
  /** Progress percentage (0-100) shown while loading. */
  progress?: number;
  /** Live job status message (e.g., "Analyzing document..."). */
  message?: string;
  /** Action invoked when clicking "Open Report" in success state. */
  onOpenReport?: () => void;
  /** Label for the report action button. */
  openReportLabel?: string;
  /** Test identifier. */
  'data-testid'?: string;
}

/**
 * Dynamic status pill for background /jobs/{job_id} polling:
 * expands with live progress, then morphs into a clickable "Report ready" chip.
 */
export const StatusIsland: React.FC<StatusIslandProps> = ({
  state,
  progress = 0,
  message = 'Analyzing media...',
  onOpenReport,
  openReportLabel = 'Open Report',
  'data-testid': testId = 'status-island',
}) => {
  const { reducedMotion, svgFilterSupported, hapticsEnabled } = useLiquidMotionEnv();
  const flatFallback = reducedMotion || !svgFilterSupported;

  useEffect(() => {
    if (state === 'success') {
      void triggerHapticFeedback(hapticsEnabled);
    }
  }, [state, hapticsEnabled]);

  const pct = Math.max(0, Math.min(100, Math.round(progress)));

  const tone =
    state === 'success'
      ? 'bg-emerald-600/95 text-white border-emerald-400/60'
      : state === 'error'
      ? 'bg-red-600/95 text-white border-red-400/60'
      : flatFallback
      ? LIQUID_FLAT_SURFACE
      : LIQUID_GLASS_SURFACE;

  const text =
    state === 'loading'
      ? `${message} ${pct}%`
      : state === 'success'
      ? 'Report ready'
      : state === 'error'
      ? message || 'Job failed'
      : message || 'Ready';

  return (
    <motion.div
      layout={!reducedMotion}
      transition={LIQUID_SPRING}
      data-testid={testId}
      data-state={state}
      data-fallback={flatFallback ? 'flat' : 'glass'}
      role="status"
      aria-live="polite"
      className={`min-h-[44px] px-4 py-2 rounded-full border inline-flex flex-wrap items-center gap-2.5 text-xs font-bold ${tone}`}
    >
      {state === 'loading' && <Loader2 className="w-4 h-4 animate-spin text-[var(--tx-cta)] shrink-0" aria-hidden="true" />}
      {state === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />}
      {state === 'error' && <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />}
      {(state === 'idle' || state === 'disabled') && (
        <Sparkles className="w-4 h-4 text-[var(--tx-cta)] shrink-0" aria-hidden="true" />
      )}

      <span className="truncate max-w-[260px]">{text}</span>

      {state === 'loading' && (
        <span className="w-16 h-1.5 rounded-full bg-black/15 dark:bg-white/15 overflow-hidden" aria-hidden="true">
          <span
            className="block h-full rounded-full bg-[var(--tx-cta)] transition-[width] duration-200"
            style={{ width: `${pct}%` }}
          />
        </span>
      )}

      {state === 'success' && onOpenReport && (
        <button
          type="button"
          onClick={onOpenReport}
          className="min-h-[36px] px-3 py-1 rounded-full bg-white text-emerald-800 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <span>{openReportLabel}</span>
          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </motion.div>
  );
};
