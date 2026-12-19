// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AmbientBackground } from './components/ui/AmbientBackground';
import { GlassCard } from './components/ui/GlassCard';
import { AuthContainer } from './components/auth/AuthContainer';
import { ThemeProvider } from './context/ThemeContext';

// Polyfill Web Animations API for happy-dom to avoid framer-motion AbortErrors
if (typeof Element !== 'undefined' && Element.prototype) {
  Element.prototype.animate = (() => ({
    finished: Promise.resolve(),
    cancel: () => {},
    play: () => {},
    pause: () => {},
    reverse: () => {},
    addEventListener: () => {},
    removeEventListener: () => {}
  })) as any;
}

describe('TrustX AI — Colorful Blurred Aurora Ambient Background & Liquid Glass', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('renders full-screen AmbientBackground with multi-orb Aurora layers and aria-hidden', async () => {
    await act(async () => {
      root.render(<AmbientBackground />);
    });

    const backdrop = container.querySelector('[data-testid="ambient-background"]') as HTMLElement;
    expect(backdrop).not.toBeNull();
    expect(backdrop.getAttribute('aria-hidden')).toBe('true');
    expect(backdrop.className).toContain('aurora-backdrop-layer');
    expect(backdrop.className).not.toContain('aurora-backdrop-layer--contained');

    const orbs = backdrop.querySelectorAll('.aurora-orb');
    expect(orbs.length).toBe(6);
  });

  it('renders contained AmbientBackground for mobile simulator without extra desktop bridge orb', async () => {
    await act(async () => {
      root.render(<AmbientBackground contained={true} />);
    });

    const backdrop = container.querySelector('[data-testid="ambient-background"]') as HTMLElement;
    expect(backdrop).not.toBeNull();
    expect(backdrop.className).toContain('aurora-backdrop-layer--contained');
    expect(backdrop.querySelectorAll('.aurora-orb').length).toBe(5);
  });

  it('defines Aurora palette, backdrop-filter blur(20px), glass-navy, pointer-events: none, mobile optimization, and reduced-motion in src/index.css', () => {
    const proc = (globalThis as any).process;
    const fs = proc.getBuiltinModule('node:fs');
    const path = proc.getBuiltinModule('node:path');
    const cssPath = path.resolve(proc.cwd(), 'src/index.css');
    const css: string = fs.readFileSync(cssPath, 'utf8');

    expect(css).toContain('backdrop-filter: blur(20px)');
    expect(css).toContain('.glass-navy');
    expect(css).toContain('pointer-events: none');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('@keyframes auroraFloatSlow');
    expect(css).toContain('@media (min-width: 768px)');
    expect(css).toContain('filter: blur(48px)');
    expect(css).toContain('radial-gradient');
    expect(css).toContain('linear-gradient');
  });

  it('GlassCard supports default, interactive, panel, and navy contrast variants', async () => {
    await act(async () => {
      root.render(
        <div>
          <GlassCard data-testid="card-default">Default</GlassCard>
          <GlassCard variant="interactive" data-testid="card-interactive">Interactive</GlassCard>
          <GlassCard variant="panel" data-testid="card-panel">Panel</GlassCard>
          <GlassCard variant="navy" data-testid="card-navy">Navy</GlassCard>
        </div>
      );
    });

    expect(container.querySelector('[data-testid="card-default"]')?.className).toContain('glass-card');
    expect(container.querySelector('[data-testid="card-interactive"]')?.className).toContain('glass-card-interactive');
    expect(container.querySelector('[data-testid="card-panel"]')?.className).toContain('glass-panel');
    expect(container.querySelector('[data-testid="card-navy"]')?.className).toContain('glass-navy');
  });

  it('AuthContainer renders botanical misty backdrop, paper-cut illustration, and frosted auth card', async () => {
    await act(async () => {
      root.render(
        <ThemeProvider>
          <AuthContainer
            onAuthSuccess={vi.fn()}
            health={{
              status: 'healthy',
              environment: 'production',
              timestamp: new Date().toISOString(),
              version: '2.0.0'
            } as any}
          />
        </ThemeProvider>
      );
    });

    expect(container.querySelector('[data-testid="botanical-backdrop"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="botanical-papercut-panel"]')).not.toBeNull();
    expect(container.querySelector('.tx-auth-card')).not.toBeNull();
  });
});
