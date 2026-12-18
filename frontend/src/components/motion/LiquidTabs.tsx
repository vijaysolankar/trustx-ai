import React, { useId, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  LIQUID_FLAT_SURFACE,
  LIQUID_GLASS_SURFACE,
  LIQUID_SPRING,
  useLiquidMotionEnv,
} from './LiquidGlass';

export interface LiquidTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: number | string;
}

export interface LiquidTabsProps<T extends string = string> {
  /** Ordered tab definitions. */
  tabs: ReadonlyArray<LiquidTabItem<T>>;
  /** Currently active tab ID. */
  activeTab: T;
  /** Selection callback. */
  onChange: (id: T) => void;
  /** Accessible label for the tablist. */
  ariaLabel: string;
  /** Compact density for case detail strips or bottom navigation. */
  layout?: 'horizontal' | 'compact';
  /** Optional class override on outer container. */
  className?: string;
  /** Unique layoutId prefix when multiple tablists are mounted simultaneously. */
  layoutId?: string;
}

/**
 * Spring-driven pill tab bar with full keyboard support (Left/Right/Home/End)
 * and flat reduced-motion fallback.
 */
export function LiquidTabs<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  ariaLabel,
  layout = 'horizontal',
  className = '',
  layoutId,
}: LiquidTabsProps<T>) {
  const autoId = useId();
  const pillId = layoutId || `liquid-tab-${autoId}`;
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const { reducedMotion, svgFilterSupported, tabVisible } = useLiquidMotionEnv();
  const flatFallback = reducedMotion || !svgFilterSupported;

  const focusAndSelect = (index: number) => {
    const target = tabs[index];
    if (!target) return;
    btnRefs.current[index]?.focus();
    onChange(target.id);
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      focusAndSelect((index + 1) % tabs.length);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      focusAndSelect((index - 1 + tabs.length) % tabs.length);
    } else if (e.key === 'Home') {
      e.preventDefault();
      focusAndSelect(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      focusAndSelect(tabs.length - 1);
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      data-fallback={flatFallback ? 'flat' : 'glass'}
      className={`inline-flex items-center gap-1 p-1 rounded-full overflow-x-auto no-scrollbar ${
        flatFallback ? LIQUID_FLAT_SURFACE : LIQUID_GLASS_SURFACE
      } ${className}`}
    >
      {tabs.map((tab, idx) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            className={`relative min-h-[44px] rounded-full font-bold whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tx-cta)] ${
              layout === 'compact' ? 'px-3 py-1.5 text-[11px]' : 'px-4 py-2 text-xs'
            } ${isActive ? 'text-[var(--tx-cta-text)]' : 'text-[var(--tx-text)] hover:bg-[var(--tx-highlight)]'}`}
          >
            {isActive &&
              (flatFallback || !tabVisible ? (
                <span className="absolute inset-0 rounded-full bg-[var(--tx-cta)]" aria-hidden="true" />
              ) : (
                <motion.span
                  layoutId={pillId}
                  transition={LIQUID_SPRING}
                  className="absolute inset-0 rounded-full bg-[var(--tx-cta)] shadow-[0_4px_14px_rgba(124,58,237,0.32)]"
                  aria-hidden="true"
                />
              ))}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-[var(--tx-warning)] text-[var(--tx-warning-text)]">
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
