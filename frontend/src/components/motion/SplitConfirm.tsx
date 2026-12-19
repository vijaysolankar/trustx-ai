import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, FileQuestion, Gavel, Loader2, X } from 'lucide-react';
import {
  LIQUID_FLAT_SURFACE,
  LIQUID_GLASS_SURFACE,
  LIQUID_SPRING,
  MotionControlState,
  triggerHapticFeedback,
  useLiquidMotionEnv,
} from './LiquidGlass';

export type SplitDecisionAction = 'APPROVED' | 'ESCALATED' | 'REQUEST_EVIDENCE';

export interface SplitConfirmProps {
  /** Controlled submission state. */
  state: MotionControlState;
  /** Mandatory officer rationale string; actions stay gated until filled. */
  reason: string;
  /** Callback when a confirmed decision is submitted. */
  onDecide: (action: SplitDecisionAction) => void;
  /** Optional status message announced after action. */
  statusText?: string;
  /** Test identifier. */
  'data-testid'?: string;
}

const ACTIONS: ReadonlyArray<{
  id: SplitDecisionAction;
  label: string;
  confirmLabel: string;
  tone: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'APPROVED',
    label: 'Approve',
    confirmLabel: 'Confirm Approve',
    tone: 'bg-emerald-600 text-white border-emerald-400/60',
    icon: <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />,
  },
  {
    id: 'ESCALATED',
    label: 'Escalate',
    confirmLabel: 'Confirm Escalate',
    tone: 'bg-amber-500 text-slate-950 border-amber-300/60',
    icon: <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />,
  },
  {
    id: 'REQUEST_EVIDENCE',
    label: 'Request evidence',
    confirmLabel: 'Confirm Request',
    tone: 'bg-[var(--tx-surface)] text-[var(--tx-text)] border-[var(--tx-border-strong)]',
    icon: <FileQuestion className="w-4 h-4 shrink-0" aria-hidden="true" />,
  },
];

/**
 * Sticky decision bar pill:
 * "Decide" pill splits into Approve / Escalate / Request evidence, enforces reason,
 * requires a second confirmation step for irreversible actions, and collapses on confirm.
 */
export const SplitConfirm: React.FC<SplitConfirmProps> = ({
  state,
  reason,
  onDecide,
  statusText,
  'data-testid': testId = 'split-confirm',
}) => {
  const [expanded, setExpanded] = useState(false);
  const [pendingAction, setPendingAction] = useState<SplitDecisionAction | null>(null);
  const [validationMsg, setValidationMsg] = useState<string | null>(null);
  const { reducedMotion, svgFilterSupported, hapticsEnabled } = useLiquidMotionEnv();
  const flatFallback = reducedMotion || !svgFilterSupported;

  const reasonValid = reason.trim().length >= 3;

  useEffect(() => {
    if (reasonValid && validationMsg) setValidationMsg(null);
  }, [reasonValid, validationMsg]);

  useEffect(() => {
    if (state === 'success') {
      setExpanded(false);
      setPendingAction(null);
      void triggerHapticFeedback(hapticsEnabled);
    }
  }, [state, hapticsEnabled]);

  const handleActionClick = (action: SplitDecisionAction) => {
    if (!reasonValid) {
      setValidationMsg('Enter a review rationale before confirming a decision.');
      return;
    }
    setValidationMsg(null);
    setPendingAction(action);
  };

  const confirmPending = () => {
    if (!pendingAction || !reasonValid) return;
    onDecide(pendingAction);
  };

  const surface = flatFallback ? LIQUID_FLAT_SURFACE : LIQUID_GLASS_SURFACE;

  return (
    <div
      data-testid={testId}
      data-state={state}
      data-fallback={flatFallback ? 'flat' : 'glass'}
      className="space-y-2"
    >
      <div className="flex flex-wrap items-center gap-2">
        {!expanded ? (
          <motion.button
            type="button"
            disabled={state === 'disabled' || state === 'loading'}
            onClick={() => setExpanded(true)}
            transition={LIQUID_SPRING}
            className={`min-h-[44px] px-5 py-2.5 rounded-full font-bold text-xs inline-flex items-center gap-2 border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tx-cta)] ${
              state === 'success'
                ? 'bg-emerald-600 text-white border-emerald-400/60'
                : 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border-[var(--tx-border-strong)]'
            }`}
          >
            {state === 'loading' ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : state === 'success' ? (
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Gavel className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {state === 'success' ? statusText || 'Decision Recorded' : state === 'loading' ? 'Recording...' : 'Decide'}
            </span>
          </motion.button>
        ) : (
          <motion.div
            key={pendingAction ? 'confirm' : 'split'}
            initial={reducedMotion ? false : { opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={LIQUID_SPRING}
            className={`p-1.5 rounded-full border inline-flex flex-wrap items-center gap-1.5 ${surface}`}
          >
            {pendingAction ? (
              <>
                <span className="px-3 text-xs font-bold">
                  {ACTIONS.find((a) => a.id === pendingAction)?.confirmLabel}?
                </span>
                <button
                  type="button"
                  disabled={state === 'loading'}
                  onClick={confirmPending}
                  className="min-h-[44px] px-4 py-2 rounded-full bg-[var(--tx-cta)] text-[var(--tx-cta-text)] text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tx-cta)]"
                >
                  {state === 'loading' ? 'Saving...' : 'Confirm Decision'}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  aria-label="Cancel decision confirmation"
                  className="min-h-[44px] px-3 py-2 rounded-full border border-[var(--tx-border)] text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                {ACTIONS.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    disabled={state === 'disabled' || state === 'loading'}
                    onClick={() => handleActionClick(act.id)}
                    className={`min-h-[44px] px-4 py-2 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tx-cta)] ${act.tone}`}
                  >
                    {act.icon}
                    <span>{act.label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  aria-label="Close decision options"
                  className="min-h-[44px] min-w-[44px] rounded-full inline-flex items-center justify-center hover:bg-[var(--tx-highlight)] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </>
            )}
          </motion.div>
        )}
      </div>

      <div aria-live="polite" className="text-[11px] font-semibold min-h-[1rem]">
        {validationMsg && <span className="text-amber-500">{validationMsg}</span>}
        {state === 'error' && statusText && <span className="text-red-500">{statusText}</span>}
        {state === 'success' && statusText && <span className="text-emerald-500">{statusText}</span>}
      </div>
    </div>
  );
};
