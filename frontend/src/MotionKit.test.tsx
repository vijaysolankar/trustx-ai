// @vitest-environment happy-dom
import React from 'react';
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { createRoot, Root } from 'react-dom/client';
import { act } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import {
  LiquidGlassProvider,
  LIQUID_GOO_FILTER_ID,
  acquireGooeyLock,
  releaseGooeyLock,
  VerifyButton,
  LiquidTabs,
  LivenessUnlock,
  SplitConfirm,
  MagneticSave,
  StatusIsland,
  MotionControlState,
} from './components/motion';
import MotionDemoPage from './components/motion/MotionDemoPage';

let container: HTMLDivElement | null = null;
let root: Root | null = null;

beforeAll(() => {
  const origAnimate = Element.prototype.animate;
  if (typeof origAnimate === 'function') {
    Element.prototype.animate = function (...args: Parameters<typeof Element.prototype.animate>) {
      const anim = origAnimate.apply(this, args);
      if (anim && anim.finished) {
        anim.finished.catch(() => {});
      }
      return anim;
    };
  }
});

function mount(node: React.ReactElement) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(node);
  });
  return container;
}

afterEach(() => {
  if (root) {
    act(() => {
      root!.unmount();
    });
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
});

describe('Phase 6 Part A — Liquid-Glass Micro-Interaction Kit', () => {
  it('mounts only one page-level SVG gooey filter and enforces single active gooey lock', () => {
    const el = mount(
      <LiquidGlassProvider svgFilterSupported={true}>
        <LiquidGlassProvider svgFilterSupported={true}>
          <VerifyButton state="loading" />
        </LiquidGlassProvider>
      </LiquidGlassProvider>
    );
    expect(document.querySelectorAll(`#${LIQUID_GOO_FILTER_ID}`).length).toBe(1);
    expect(el.querySelector('[data-testid="verify-button"]')?.getAttribute('data-fallback')).toBe('glass');

    // VerifyButton state="loading" currently holds the single active gooey lock
    expect(acquireGooeyLock('owner-a')).toBe(false);

    // Unmount VerifyButton to release its lock, then verify mutual exclusion
    act(() => {
      root!.unmount();
    });
    root = null;
    expect(acquireGooeyLock('owner-a')).toBe(true);
    expect(acquireGooeyLock('owner-b')).toBe(false);
    releaseGooeyLock('owner-a');
    expect(acquireGooeyLock('owner-b')).toBe(true);
    releaseGooeyLock('owner-b');
  });

  it('falls back to flat pills when reducedMotion or no SVG filter support', () => {
    const el = mount(
      <LiquidGlassProvider reducedMotion={true} svgFilterSupported={false}>
        <VerifyButton state="error" errorMessage="Network failed" />
        <MagneticSave state="success" />
        <StatusIsland state="loading" progress={62} message="Analyzing..." />
      </LiquidGlassProvider>
    );
    expect(el.querySelector('[data-testid="verify-button"]')?.getAttribute('data-fallback')).toBe('flat');
    expect(el.querySelector('[data-testid="magnetic-save"]')?.getAttribute('data-fallback')).toBe('flat');
    expect(el.querySelector('[data-testid="status-island"]')?.getAttribute('data-fallback')).toBe('flat');
    expect(el.textContent).toContain('Network failed');
    expect(el.textContent).toContain('Saved');
    expect(el.textContent).toContain('Analyzing... 62%');
    expect(el.querySelectorAll('[aria-live="polite"]').length).toBeGreaterThanOrEqual(3);
  });

  it('supports keyboard ArrowRight, ArrowLeft, Home, and End navigation on LiquidTabs', () => {
    const onChange = vi.fn();
    const el = mount(
      <LiquidGlassProvider>
        <LiquidTabs
          ariaLabel="Section navigation"
          activeTab="a"
          onChange={onChange}
          tabs={[
            { id: 'a', label: 'Overview' },
            { id: 'b', label: 'Cases' },
            { id: 'c', label: 'Audit' },
          ]}
        />
      </LiquidGlassProvider>
    );

    const tablist = el.querySelector('[role="tablist"]');
    expect(tablist).not.toBeNull();
    const tabs = Array.from(el.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    expect(tabs).toHaveLength(3);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    act(() => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledWith('b');

    act(() => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledWith('c');

    act(() => {
      tabs[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledWith('a');

    act(() => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledWith('c');
  });

  it('SplitConfirm blocks action without reason and requires second confirmation step', () => {
    const onDecide = vi.fn();
    const el = mount(
      <LiquidGlassProvider>
        <SplitConfirm state="idle" reason="" onDecide={onDecide} />
      </LiquidGlassProvider>
    );

    const decideBtn = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Decide'));
    expect(decideBtn).toBeDefined();

    act(() => {
      decideBtn!.click();
    });

    const approveBtn = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Approve');
    expect(approveBtn).toBeDefined();
    act(() => {
      approveBtn!.click();
    });
    expect(onDecide).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Enter a review rationale');

    // Now render with valid reason and confirm two-step flow
    act(() => {
      root!.render(
        <LiquidGlassProvider>
          <SplitConfirm state="idle" reason="All forensic metrics verified cleanly." onDecide={onDecide} />
        </LiquidGlassProvider>
      );
    });
    const approveBtn2 = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Approve');
    act(() => {
      approveBtn2!.click();
    });
    expect(onDecide).not.toHaveBeenCalled();
    const confirmBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Confirm Decision')
    );
    expect(confirmBtn).toBeDefined();
    act(() => {
      confirmBtn!.click();
    });
    expect(onDecide).toHaveBeenCalledWith('APPROVED');
  });

  it('LivenessUnlock reflects real states and renders StatusIsland action when ready', () => {
    const onRetry = vi.fn();
    const onOpenReport = vi.fn();
    const states: MotionControlState[] = ['idle', 'loading', 'success', 'error', 'disabled'];

    const el = mount(
      <LiquidGlassProvider>
        <div>
          {states.map((st) => (
            <VerifyButton key={st} state={st} />
          ))}
          <LivenessUnlock state="error" statusMessage="Glare detected" onRetry={onRetry} />
          <StatusIsland state="success" onOpenReport={onOpenReport} />
        </div>
      </LiquidGlassProvider>
    );

    expect(el.textContent).toContain('Try again');
    expect(el.textContent).toContain('Glare detected');
    expect(el.textContent).toContain('Report ready');

    const retakeBtn = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Retake Selfie'));
    act(() => {
      retakeBtn!.click();
    });
    expect(onRetry).toHaveBeenCalled();

    const openBtn = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Open Report'));
    act(() => {
      openBtn!.click();
    });
    expect(onOpenReport).toHaveBeenCalled();
  });

  it('MotionDemoPage renders all 6 kit sections and supports theme & reduced-motion toggles', () => {
    const el = mount(
      <ThemeProvider>
        <MotionDemoPage />
      </ThemeProvider>
    );
    expect(el.textContent).toContain('VerifyButton');
    expect(el.textContent).toContain('LiquidTabs');
    expect(el.textContent).toContain('LivenessUnlock');
    expect(el.textContent).toContain('SplitConfirm');
    expect(el.textContent).toContain('MagneticSave');
    expect(el.textContent).toContain('StatusIsland');

    const rmToggle = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Reduced Motion:')
    );
    act(() => {
      rmToggle!.click();
    });
    expect(rmToggle!.textContent).toContain('ON');
  });
});
