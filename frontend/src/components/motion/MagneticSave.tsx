import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Bookmark, Check, Loader2 } from 'lucide-react';
import {
  LIQUID_FLAT_SURFACE,
  LIQUID_GLASS_SURFACE,
  LIQUID_TIGHT_SPRING,
  MotionControlState,
  triggerHapticFeedback,
  useLiquidMotionEnv,
} from './LiquidGlass';

export interface MagneticSaveProps {
  /** Controlled save lifecycle state. */
  state: MotionControlState;
  /** Click handler for saving draft, notes, or bookmark. */
  onClick?: () => void;
  /** Idle label. */
  idleLabel?: string;
  /** Saved label. */
  savedLabel?: string;
  /** Optional small collection tag shown inside the pill. */
  collectionTag?: string;
  /** Test identifier. */
  'data-testid'?: string;
}

/**
 * Magnetic save pill that subtly tracks pointer offset and confirms "Saved" with a check.
 */
export const MagneticSave: React.FC<MagneticSaveProps> = ({
  state,
  onClick,
  idleLabel = 'Save Draft',
  savedLabel = 'Saved',
  collectionTag = 'Draft',
  'data-testid': testId = 'magnetic-save',
}) => {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const { reducedMotion, svgFilterSupported, tabVisible, hapticsEnabled } = useLiquidMotionEnv();
  const flatFallback = reducedMotion || !svgFilterSupported;

  useEffect(() => {
    if (state === 'success') {
      void triggerHapticFeedback(hapticsEnabled);
    }
  }, [state, hapticsEnabled]);

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (reducedMotion || !tabVisible || state === 'disabled' || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const dx = ((e.clientX - (rect.left + rect.width / 2)) / Math.max(1, rect.width / 2)) * 5;
    const dy = ((e.clientY - (rect.top + rect.height / 2)) / Math.max(1, rect.height / 2)) * 3;
    setOffset({ x: dx, y: dy });
  };

  const resetOffset = () => setOffset({ x: 0, y: 0 });

  const surface =
    state === 'success'
      ? 'bg-emerald-600 text-white border-emerald-400/60'
      : state === 'error'
      ? 'bg-red-600 text-white border-red-400/60'
      : flatFallback
      ? LIQUID_FLAT_SURFACE
      : LIQUID_GLASS_SURFACE;

  const label =
    state === 'loading'
      ? 'Saving...'
      : state === 'success'
      ? savedLabel
      : state === 'error'
      ? 'Save Failed'
      : idleLabel;

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <motion.button
        ref={btnRef}
        type="button"
        data-testid={testId}
        data-state={state}
        data-fallback={flatFallback ? 'flat' : 'glass'}
        disabled={state === 'disabled' || state === 'loading'}
        onClick={onClick}
        onPointerMove={handlePointerMove}
        onPointerLeave={resetOffset}
        animate={reducedMotion || !tabVisible ? undefined : { x: offset.x, y: offset.y }}
        transition={LIQUID_TIGHT_SPRING}
        className={`min-h-[44px] px-4 py-2 rounded-full border text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tx-cta)] ${surface}`}
      >
        {state === 'loading' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
        ) : state === 'success' ? (
          <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Bookmark className="w-3.5 h-3.5 text-[var(--tx-cta)] shrink-0" aria-hidden="true" />
        )}
        <span>{label}</span>
        {collectionTag && state !== 'success' && (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--tx-highlight)] border border-[var(--tx-border)]">
            {collectionTag}
          </span>
        )}
      </motion.button>
      <span className="sr-only" aria-live="polite">
        {label}
      </span>
    </div>
  );
};
