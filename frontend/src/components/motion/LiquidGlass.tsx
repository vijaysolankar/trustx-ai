import React, { createContext, useContext, useEffect, useState } from 'react';

/** Explicit controlled states shared across the liquid micro-interaction kit. */
export type MotionControlState = 'idle' | 'loading' | 'success' | 'error' | 'disabled';

/** Spring presets tuned for responsive 60 fps pill transitions. */
export const LIQUID_SPRING = { type: 'spring' as const, stiffness: 420, damping: 30, mass: 0.85 };
export const LIQUID_TIGHT_SPRING = { type: 'spring' as const, stiffness: 520, damping: 34 };

export const LIQUID_GOO_FILTER_ID = 'tx-liquid-goo';

/** Shared glass surface class aligned with TrustX light & dark tokens. */
export const LIQUID_GLASS_SURFACE =
  'backdrop-blur-md bg-[var(--glass-surface)] border border-[var(--tx-border-strong)] shadow-[var(--glass-shadow)] text-[var(--tx-text)]';

/** Flat fallback surface when SVG filters or motion are disabled. */
export const LIQUID_FLAT_SURFACE =
  'bg-[var(--tx-surface)] border border-[var(--tx-border-strong)] shadow-sm text-[var(--tx-text)]';

interface MotionEnvContextValue {
  reducedMotion: boolean;
  svgFilterSupported: boolean;
  tabVisible: boolean;
  hapticsEnabled: boolean;
  activeGooeyOwner: string | null;
  acquireGooey: (id: string) => boolean;
  releaseGooey: (id: string) => void;
}

let _globalActiveGooey: string | null = null;
const _gooeyListeners = new Set<(owner: string | null) => void>();

function notifyGooey() {
  _gooeyListeners.forEach((cb) => cb(_globalActiveGooey));
}

export function acquireGooeyLock(ownerId: string): boolean {
  if (_globalActiveGooey && _globalActiveGooey !== ownerId) {
    return false;
  }
  _globalActiveGooey = ownerId;
  notifyGooey();
  return true;
}

export function releaseGooeyLock(ownerId: string): void {
  if (_globalActiveGooey === ownerId) {
    _globalActiveGooey = null;
    notifyGooey();
  }
}

export function useReducedMotionPref(override?: boolean): boolean {
  const [prefersReduced, setPrefersReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return override !== undefined ? override : prefersReduced;
}

export function useSvgFilterSupport(override?: boolean): boolean {
  const [supported] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    return typeof (window as unknown as { SVGFEColorMatrixElement?: unknown }).SVGFEColorMatrixElement !== 'undefined';
  });
  return override !== undefined ? override : supported;
}

export function useDocumentVisibility(): boolean {
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof document === 'undefined') return true;
    return document.visibilityState !== 'hidden';
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  return visible;
}

/** Optional Capacitor Haptics light impact on success; safe no-op on web. */
export async function triggerHapticFeedback(enabled?: boolean): Promise<void> {
  if (typeof window === 'undefined') return;
  const settingEnabled =
    enabled !== undefined
      ? enabled
      : (() => {
          try {
            return localStorage.getItem('trustx_haptics_enabled') === 'true';
          } catch {
            return false;
          }
        })();
  if (!settingEnabled) return;
  try {
    const cap = (window as unknown as {
      Capacitor?: { Plugins?: { Haptics?: { impact?: (opts: { style: string }) => Promise<void> } } };
    }).Capacitor;
    if (cap?.Plugins?.Haptics?.impact) {
      await cap.Plugins.Haptics.impact({ style: 'LIGHT' });
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(12);
    }
  } catch {
    // Graceful no-op on unsupported environments
  }
}

const MotionEnvContext = createContext<MotionEnvContextValue>({
  reducedMotion: false,
  svgFilterSupported: true,
  tabVisible: true,
  hapticsEnabled: false,
  activeGooeyOwner: null,
  acquireGooey: acquireGooeyLock,
  releaseGooey: releaseGooeyLock,
});

export interface LiquidGlassProviderProps {
  children: React.ReactNode;
  /** Optional override for dev playground reduced-motion toggle. */
  reducedMotion?: boolean;
  /** Optional override for testing no-SVG-filter fallback. */
  svgFilterSupported?: boolean;
  /** Optional opt-in haptic feedback setting for Capacitor mobile builds. */
  hapticsEnabled?: boolean;
}

/**
 * Provides reduced-motion, visibility pausing, single-gooey-lock coordination,
 * and mounts a single page-level SVG gooey filter definition.
 */
export const LiquidGlassProvider: React.FC<LiquidGlassProviderProps> = ({
  children,
  reducedMotion: rmOverride,
  svgFilterSupported: svgOverride,
  hapticsEnabled = false,
}) => {
  const reducedMotion = useReducedMotionPref(rmOverride);
  const svgFilterSupported = useSvgFilterSupport(svgOverride);
  const tabVisible = useDocumentVisibility();
  const [activeGooeyOwner, setActiveGooeyOwner] = useState<string | null>(_globalActiveGooey);

  useEffect(() => {
    const listener = (owner: string | null) => setActiveGooeyOwner(owner);
    _gooeyListeners.add(listener);
    return () => {
      _gooeyListeners.delete(listener);
    };
  }, []);

  return (
    <MotionEnvContext.Provider
      value={{
        reducedMotion,
        svgFilterSupported,
        tabVisible,
        hapticsEnabled,
        activeGooeyOwner,
        acquireGooey: acquireGooeyLock,
        releaseGooey: releaseGooeyLock,
      }}
    >
      <LiquidGlassFilter />
      {children}
    </MotionEnvContext.Provider>
  );
};

export function useLiquidMotionEnv(): MotionEnvContextValue {
  return useContext(MotionEnvContext);
}

let _filterMounted = false;

/**
 * Single page-level SVG gooey filter (<feGaussianBlur> + <feColorMatrix>).
 * Renders only once even if mounted multiple times simultaneously.
 */
export const LiquidGlassFilter: React.FC = () => {
  const [shouldRender] = useState(() => {
    if (typeof document === 'undefined' || _filterMounted || document.getElementById(LIQUID_GOO_FILTER_ID)) {
      return false;
    }
    _filterMounted = true;
    return true;
  });

  useEffect(() => {
    return () => {
      if (shouldRender) {
        _filterMounted = false;
      }
    };
  }, [shouldRender]);

  if (!shouldRender) return null;

  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      className="fixed -left-[9999px] -top-[9999px] pointer-events-none"
    >
      <defs>
        <filter id={LIQUID_GOO_FILTER_ID} colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
          <feColorMatrix
            in="blur"
            mode="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9"
            result="goo"
          />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </defs>
    </svg>
  );
};
