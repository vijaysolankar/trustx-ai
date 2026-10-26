// @vitest-environment happy-dom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { TrustXLogo } from './components/ui/TrustXLogo';
import { TrustXLetterhead } from './components/ui/TrustXLetterhead';
import { TrustXIntro } from './components/ui/TrustXIntro';
import { ThemeToggle } from './components/ui/ThemeToggle';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { AuthContainer } from './components/auth/AuthContainer';

// Polyfill Web Animations API for happy-dom to avoid framer-motion AbortErrors
if (typeof Element !== 'undefined' && Element.prototype) {
  Element.prototype.animate = () => ({
    finished: Promise.resolve(),
    cancel: () => {},
    play: () => {},
    pause: () => {},
    reverse: () => {},
    addEventListener: () => {},
    removeEventListener: () => {}
  } as any);
}

describe('TrustX AI — Branding Integration, Letterhead, Intro & Theme Suite', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
  });

  it('Requirement 2: TrustXLogo renders symbol, compact, and full variants with accessible attributes', async () => {
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <div>
          <div data-testid="logo-full">
            <TrustXLogo variant="full" size="md" />
          </div>
          <div data-testid="logo-compact">
            <TrustXLogo variant="compact" size="sm" />
          </div>
          <div data-testid="logo-symbol">
            <TrustXLogo variant="symbol" size="lg" />
          </div>
        </div>
      );
    });

    const fullEl = container.querySelector('[data-testid="logo-full"]');
    expect(fullEl?.textContent).toContain('TrustX AI');
    expect(fullEl?.textContent).toContain('Digital Trust. Safer Tomorrow.');
    expect(fullEl?.querySelector('svg')).not.toBeNull();

    const compactEl = container.querySelector('[data-testid="logo-compact"]');
    expect(compactEl?.textContent).toContain('TrustX AI');
    expect(compactEl?.textContent).not.toContain('Digital Trust. Safer Tomorrow.');
    expect(compactEl?.querySelector('svg')).not.toBeNull();

    const symbolEl = container.querySelector('[data-testid="logo-symbol"]');
    expect(symbolEl?.querySelector('svg')).not.toBeNull();
    // Symbol only has the SVG icon, no text node
    expect(symbolEl?.querySelector('h1')).toBeNull();
    expect(symbolEl?.querySelector('span.text-xs')).toBeNull();

    await act(async () => {
      root.unmount();
    });
  });

  it('Requirement 3: TrustXLetterhead renders branding, accent divider, document metadata, and required owner contact', async () => {
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <TrustXLetterhead
          documentTitle="Digital Forensic Audit Certificate"
          caseId="CASE-7890-ALPHA"
          date="2026-10-25"
          classification="OFFICIAL FORENSIC RECORD"
        >
          <div data-testid="report-body">
            <p>Verification passed with 94.2 Digital Trust Score.</p>
          </div>
        </TrustXLetterhead>
      );
    });

    // Verify Header Branding
    expect(container.textContent).toContain('TrustX AI');
    expect(container.textContent).toContain('Digital Trust. Safer Tomorrow.');
    expect(container.textContent).toContain('Digital Forensic Audit Certificate');
    expect(container.textContent).toContain('CASE-7890-ALPHA');
    expect(container.textContent).toContain('2026-10-25');
    expect(container.textContent).toContain('OFFICIAL FORENSIC RECORD');

    // Verify Body Content
    const bodyEl = container.querySelector('[data-testid="report-body"]');
    expect(bodyEl?.textContent).toContain('Verification passed with 94.2 Digital Trust Score.');

    // Verify Footer and exact owner contact requirement: vijaysolankar.ce@gmail.com
    expect(container.textContent).toContain('vijaysolankar.ce@gmail.com');
    expect(container.textContent).toContain('Digital Trust. Safer Tomorrow.');
    expect(container.textContent).toContain('Cryptographic Attestation & Multi-Modal Fusion Ledger');

    // Verify no fabricated postal addresses or phone numbers
    expect(container.textContent).not.toContain('Tel:');
    expect(container.textContent).not.toContain('Phone:');
    expect(container.textContent).not.toContain('Street');

    await act(async () => {
      root.unmount();
    });
  });

  it('Requirement 4: TrustXIntro animates, can be skipped via key/click, and respects sessionStorage', async () => {
    const onComplete = vi.fn();
    const root = createRoot(container);

    // 1. Initial mount without prior session storage -> displays intro
    await act(async () => {
      root.render(<TrustXIntro onComplete={onComplete} duration={1200} />);
    });

    const introEl = container.querySelector('[data-testid="trustx-intro"]');
    expect(introEl).not.toBeNull();
    expect(container.textContent).toContain('TrustX AI');
    expect(container.textContent).toContain('Digital Trust. Safer Tomorrow.');

    // 2. User presses Escape key to skip intro immediately
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await new Promise((r) => setTimeout(r, 300));
    });

    expect(onComplete).toHaveBeenCalled();
    expect(sessionStorage.getItem('trustx_intro_seen')).toBe('true');

    // 3. Second mount when trustx_intro_seen is true -> completes immediately without showing intro
    const secondOnComplete = vi.fn();
    await act(async () => {
      root.render(<TrustXIntro onComplete={secondOnComplete} duration={1200} />);
    });

    expect(secondOnComplete).toHaveBeenCalled();

    await act(async () => {
      root.unmount();
    });
  });

  it('Requirement 5: Login Page has no horizontal overflow and supports viewport centering across 320px to 430px', async () => {
    const root = createRoot(container);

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

    // Check presence of logo and unauthenticated theme toggle
    const logoEl = container.querySelector('[data-testid="trustx-logo"]') || container.querySelector('[aria-label*="TrustX"]');
    expect(logoEl).not.toBeNull();
    expect(container.textContent).toContain('Digital Trust. Safer Tomorrow.');

    const themeToggle = container.querySelector('[aria-label*="theme"]');
    expect(themeToggle).not.toBeNull();

    // Verify container classes guarantee horizontal clipping and safe vertical centering
    const authWrapper = container.firstElementChild as HTMLElement;
    expect(authWrapper.className).toContain('overflow-x-hidden');

    // Check inner card has my-auto or responsive vertical margin protection
    const cardEl = container.querySelector('.glass-panel');
    expect(cardEl).not.toBeNull();
    expect(cardEl?.className).toContain('my-auto');

    // Test responsive widths
    const testWidths = [320, 360, 390, 430];
    for (const w of testWidths) {
      window.innerWidth = w;
      window.dispatchEvent(new Event('resize'));
      expect(authWrapper.className).toContain('w-full');
    }

    await act(async () => {
      root.unmount();
    });
  });

  it('Requirement 6: ThemeContext provides Light, Dark, System modes with localStorage persistence', async () => {
    const root = createRoot(container);

    const ThemeTester: React.FC = () => {
      const { theme, actualTheme, setTheme, cycleTheme } = useTheme();
      return (
        <div>
          <span data-testid="current-theme">{theme}</span>
          <span data-testid="actual-theme">{actualTheme}</span>
          <button data-testid="set-light" onClick={() => setTheme('light')}>Set Light</button>
          <button data-testid="set-dark" onClick={() => setTheme('dark')}>Set Dark</button>
          <button data-testid="set-system" onClick={() => setTheme('system')}>Set System</button>
          <button data-testid="cycle" onClick={cycleTheme}>Cycle</button>
          <ThemeToggle variant="segmented" />
        </div>
      );
    };

    await act(async () => {
      root.render(
        <ThemeProvider>
          <ThemeTester />
        </ThemeProvider>
      );
    });

    const currentTheme = container.querySelector('[data-testid="current-theme"]');
    const actualTheme = container.querySelector('[data-testid="actual-theme"]');

    // Initial state defaults to system
    expect(currentTheme?.textContent).toBe('system');

    // 1. Switch to Dark
    const setDarkBtn = container.querySelector('[data-testid="set-dark"]') as HTMLButtonElement;
    await act(async () => {
      setDarkBtn.click();
    });
    expect(currentTheme?.textContent).toBe('dark');
    expect(actualTheme?.textContent).toBe('dark');
    expect(localStorage.getItem('trustx_theme')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.classList.contains('light')).toBe(false);

    // 2. Switch to Light
    const setLightBtn = container.querySelector('[data-testid="set-light"]') as HTMLButtonElement;
    await act(async () => {
      setLightBtn.click();
    });
    expect(currentTheme?.textContent).toBe('light');
    expect(actualTheme?.textContent).toBe('light');
    expect(localStorage.getItem('trustx_theme')).toBe('light');
    expect(document.documentElement.classList.contains('light')).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    // 3. Cycle theme
    const cycleBtn = container.querySelector('[data-testid="cycle"]') as HTMLButtonElement;
    await act(async () => {
      cycleBtn.click();
    });
    // From light -> system
    expect(currentTheme?.textContent).toBe('system');
    expect(localStorage.getItem('trustx_theme')).toBe('system');

    await act(async () => {
      root.unmount();
    });
  });
});
