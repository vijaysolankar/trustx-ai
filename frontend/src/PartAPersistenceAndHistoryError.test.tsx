// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as api from './api';
import { MediaHistoryTable } from './components/media/MediaHistoryTable';
import { DocumentAnalysisView } from './components/documents/DocumentAnalysisView';
import { OfficerVerificationsPanel } from './components/cases/OfficerVerificationsPanel';
import { clearHistorySnapshots, saveHistorySnapshot } from './utils/historyCache';

if (typeof Element !== 'undefined' && Element.prototype) {
  Element.prototype.animate = (() => ({
    finished: Promise.resolve(),
    cancel: () => {},
    play: () => {},
    pause: () => {},
    reverse: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as any;
}

describe('Part A — History Error States, Offline Cache Labelling & Silent Token Refresh', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await clearHistorySnapshots();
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

  it('MediaHistoryTable shows error state with Retry on API failure (never misleading empty state) and recovers on retry', async () => {
    const historySpy = vi
      .spyOn(api, 'getMediaHistory')
      .mockRejectedValueOnce(new Error('503 Service Unavailable'))
      .mockResolvedValueOnce({
        reports: [
          {
            report_id: 'REP-RECOVER-1',
            dt_id: 'DT-MED-901',
            analysis_id: 'ANL-901',
            filename: 'passport_scan.jpg',
            media_type: 'image',
            file_format: 'JPEG',
            file_size_bytes: 20480,
            primary_category: 'Authentic / Camera-Captured',
            trust_score: 91.5,
            risk_tier: 'LOW_RISK_FAST_TRACK',
            defensible_status: 'Verified',
            created_at: '2026-12-19T00:00:00Z',
          } as any,
        ],
        count: 1,
      });

    await act(async () => {
      root.render(<MediaHistoryTable onSelectReport={vi.fn()} onNotify={vi.fn()} />);
      await new Promise((r) => setTimeout(r, 30));
    });

    const errBlock = container.querySelector('[data-testid="media-history-error"]');
    expect(errBlock).not.toBeNull();
    expect(container.textContent).toContain('Could not load forensic history');
    expect(container.textContent).toContain('503 Service Unavailable');
    expect(container.textContent).not.toContain('No Forensic Analyses Found');

    const retryBtn = Array.from(errBlock!.querySelectorAll('button')).find((b) =>
      /retry/i.test(b.textContent || '')
    ) as HTMLButtonElement;
    expect(retryBtn).toBeDefined();

    await act(async () => {
      retryBtn.click();
      await new Promise((r) => setTimeout(r, 30));
    });

    expect(historySpy).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain('passport_scan.jpg');
  });

  it('MediaHistoryTable labels cached offline fallback as "Offline copy (may be outdated)"', async () => {
    await saveHistorySnapshot('default', 'media_reports', [
      {
        report_id: 'REP-CACHED-1',
        dt_id: 'DT-MED-CACHED',
        analysis_id: 'ANL-CACHED',
        filename: 'cached_id_card.png',
        media_type: 'image',
        file_format: 'PNG',
        file_size_bytes: 12000,
        primary_category: 'Needs Human Review',
        trust_score: 77.0,
        risk_tier: 'MODERATE_RISK_REVIEW',
        defensible_status: 'Needs Review',
        created_at: '2026-12-18T12:00:00Z',
      },
    ]);

    vi.spyOn(api, 'getMediaHistory').mockRejectedValueOnce(new Error('Network offline'));

    await act(async () => {
      root.render(<MediaHistoryTable onSelectReport={vi.fn()} onNotify={vi.fn()} />);
      await new Promise((r) => setTimeout(r, 30));
    });

    const banner = container.querySelector('[data-testid="media-history-offline-banner"]');
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain('Offline copy (may be outdated)');
    expect(container.textContent).toContain('cached_id_card.png');
  });

  it('DocumentAnalysisView shows error state with Retry when Reload History fails', async () => {
    vi.spyOn(api, 'fetchDocuments').mockRejectedValueOnce(new Error('Backend connection refused'));

    await act(async () => {
      root.render(<DocumentAnalysisView onNotify={vi.fn()} />);
      await new Promise((r) => setTimeout(r, 30));
    });

    const errBlock = container.querySelector('[data-testid="document-history-error"]');
    expect(errBlock).not.toBeNull();
    expect(container.textContent).toContain('Could not load document history');
    expect(container.textContent).toContain('Backend connection refused');
  });

  it('Silently refreshes an expired HS256 JWT via /auth/refresh and retries the API request', async () => {
    const fakeHeader = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const fakeExpiredTok = `${fakeHeader}.e30.sigold`;
    const fakeFreshTok = `${fakeHeader}.e30.signew`;

    api.setAuthToken(fakeExpiredTok, true);
    api.setRefreshToken('refresh-tok-1', true);

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        return new Response(
          JSON.stringify({
            access_token: fakeFreshTok,
            refresh_token: 'refresh-tok-2',
            token_type: 'bearer',
            user: {
              id: 'USR-1',
              email: 'officer@trustx.ai',
              full_name: 'Officer One',
              role: 'Senior Trust Officer',
              badge_id: 'AUTH-1',
              department: 'Forensics',
              created_at: '2026-12-19T00:00:00Z',
              is_active: true,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const authHeader = new Headers(init?.headers).get('Authorization');
      if (authHeader === `Bearer ${fakeExpiredTok}`) {
        return new Response(JSON.stringify({ detail: 'Token expired' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (authHeader === `Bearer ${fakeFreshTok}`) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ detail: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const docs = await api.fetchDocuments(10);
    expect(docs).toEqual([]);
    expect(api.getAuthToken()).toBe(fakeFreshTok);
    expect(api.getRefreshToken()).toBe('refresh-tok-2');
    expect(fetchMock).toHaveBeenCalledTimes(3);

    vi.unstubAllGlobals();
  });

  it('OfficerVerificationsPanel shows error + Retry on API failure instead of empty state', async () => {
    const offSpy = vi
      .spyOn(api, 'fetchOfficerVerifications')
      .mockRejectedValueOnce(new Error('500 Database unavailable'))
      .mockResolvedValueOnce([]);

    await act(async () => {
      root.render(<OfficerVerificationsPanel onNotify={vi.fn()} />);
      await new Promise((r) => setTimeout(r, 30));
    });

    const errBlock = container.querySelector('[data-testid="officer-verifications-error"]');
    expect(errBlock).not.toBeNull();
    expect(container.textContent).toContain('Could not load applicant submissions');
    expect(container.textContent).not.toContain('No submitted applicant verification records found');

    const retryBtn = Array.from(errBlock!.querySelectorAll('button')).find((b) =>
      /retry/i.test(b.textContent || '')
    ) as HTMLButtonElement;
    expect(retryBtn).toBeDefined();

    await act(async () => {
      retryBtn.click();
      await new Promise((r) => setTimeout(r, 30));
    });

    expect(offSpy).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain('No submitted applicant verification records found');
  });
});
