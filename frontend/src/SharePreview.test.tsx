// @vitest-environment happy-dom
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createRoot, Root } from 'react-dom/client';
import { act } from 'react';
import { ShareCredentialCard } from './components/applicant/ShareCredentialCard';
import { buildQrMatrix } from './utils/qrSvg';
import indexHtml from '../index.html?raw';

let container: HTMLDivElement | null = null;
let root: Root | null = null;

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
  vi.restoreAllMocks();
});

describe('Phase 6 Part B — OpenGraph & Share UI', () => {
  it('renders ShareCredentialCard with QR SVG, privacy note, copy link, and native share', async () => {
    const shareMock = vi.fn().mockResolvedValue(undefined);
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: shareMock, configurable: true });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(<ShareCredentialCard token="VTOK-TEST-1234" certId="CERT-2026-99" />);
    });

    expect(container.querySelector('[data-testid="share-privacy-note"]')?.textContent).toContain(
      'Anyone with this link can see your verification status, not your documents.'
    );
    const svg = container.querySelector('svg[role="img"]');
    expect(svg).not.toBeNull();
    expect(svg!.querySelectorAll('rect').length).toBeGreaterThan(30);

    const shareBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Share'));
    await act(async () => {
      shareBtn!.click();
    });
    expect(shareMock).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'https://trustx-ai.web.app/share/verify/VTOK-TEST-1234?id=CERT-2026-99',
      })
    );

    const copyBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Copy Link')
    );
    await act(async () => {
      copyBtn!.click();
    });
    expect(writeTextMock).toHaveBeenCalledWith(
      'https://trustx-ai.web.app/share/verify/VTOK-TEST-1234?id=CERT-2026-99'
    );
  });

  it('generates valid square QR matrices for TrustX share URLs', () => {
    const matrix = buildQrMatrix('https://trustx-ai.web.app/share/verify/VTOK-ABCD-1234');
    expect(matrix.length).toBeGreaterThanOrEqual(21);
    expect(matrix.every((row) => row.length === matrix.length)).toBe(true);
  });

  it('frontend/index.html defines required OpenGraph, Twitter, canonical, and manifest tags', () => {
    for (const tag of [
      'property="og:type"',
      'property="og:site_name"',
      'property="og:title"',
      'property="og:description"',
      'property="og:url"',
      'property="og:image" content="https://trustx-ai.web.app/og-trustx.png"',
      'property="og:image:width" content="1200"',
      'property="og:image:height" content="630"',
      'property="og:image:alt"',
      'property="og:locale"',
      'name="twitter:card" content="summary_large_image"',
      'rel="canonical"',
      'rel="manifest"',
    ]) {
      expect(indexHtml).toContain(tag);
    }
  });
});
