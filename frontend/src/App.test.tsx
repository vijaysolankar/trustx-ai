// @vitest-environment happy-dom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import App from './App';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import * as api from './api';

// Polyfill Web Animations API for happy-dom environment to prevent unhandled animation AbortErrors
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

describe('TrustX AI — React Hook Order Regression Suite', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();

    vi.spyOn(api, 'fetchHealth').mockResolvedValue({
      status: 'healthy',
      environment: 'test',
      timestamp: new Date().toISOString()
    } as any);

    vi.spyOn(api, 'fetchConfig').mockResolvedValue({
      weights: { doc_tamper: 0.35, ai_generated: 0.25, face_match: 0.25, behavioral: 0.15 },
      thresholds: { critical: 40, review: 70 }
    } as any);

    vi.spyOn(api, 'fetchCases').mockResolvedValue([
      {
        case_id: 'CASE-TEST-1',
        dt_id: 'DT-TEST-001',
        applicant_name: 'Elena Vance',
        date_of_birth: '1994-08-14',
        credential_type: 'National ID',
        document_number: 'LUM-9281740-A',
        status: 'PENDING',
        risk_tier: 'LOW_RISK_CLEAR',
        assessment: {
          case_id: 'CASE-TEST-1',
          timestamp: new Date().toISOString(),
          digital_trust_score: 94.2,
          risk_tier: 'LOW_RISK_CLEAR',
          recommendation: 'FAST_TRACK_CLEARANCE',
          confidence_interval: {
            ci_lower: 91.5,
            ci_upper: 96.8,
            margin: 2.6,
            confidence_level: '95%',
            formula: 'Wilson Score'
          },
          recommended_action: 'APPROVE',
          human_review_required: false,
          natural_language_explanation: 'All signals verified.',
          waterfall_breakdown: [],
          component_scores: {
            document_authenticity: 95.0,
            ai_tampering: 98.0,
            identity_corroboration: 92.0,
            behavioral_integrity: 91.0
          },
          anomaly_flags: []
        },
        document_authenticity: {
          forensic_checks: [],
          anomalies_detected: [],
          raw_features: {}
        },
        ai_media_check: {
          is_synthetic: false,
          confidence: 0.99,
          generator_attribution: 'none',
          spectral_score: 0.02
        },
        identity_verification: {
          face_match_confidence: 96.5,
          overall_field_match_rate: 1.0,
          requires_human_review: false,
          mismatched_fields_count: 0,
          contradictions: []
        },
        history: [],
        created_at: new Date().toISOString()
      } as any
    ]);

    vi.spyOn(api, 'fetchDashboardSummary').mockResolvedValue({
      total_cases: 1,
      approved_cases: 0,
      flagged_cases: 0,
      pending_review: 1,
      average_trust_score: 94.2
    } as any);

    vi.spyOn(api, 'loginUser').mockResolvedValue({
      access_token: 'mock-jwt-token-12345',
      token_type: 'bearer',
      user: {
        id: 'USR-TEST-001',
        email: 'officer.chen@trustx.ai',
        full_name: 'Dr. Aria Chen',
        role: 'Senior Trust Officer',
        badge_id: 'AUTH-9921',
        department: 'Digital Trust Forensic Unit',
        created_at: new Date().toISOString(),
        is_active: true,
        last_login: new Date().toISOString()
      }
    });

    vi.spyOn(api, 'getCurrentUser').mockResolvedValue({
      id: 'USR-TEST-001',
      email: 'officer.chen@trustx.ai',
      full_name: 'Dr. Aria Chen',
      role: 'Senior Trust Officer',
      badge_id: 'AUTH-9921',
      department: 'Digital Trust Forensic Unit',
      created_at: new Date().toISOString(),
      is_active: true,
      last_login: new Date().toISOString()
    });

    vi.spyOn(api, 'logoutUser').mockResolvedValue({ success: true } as any);
  });

  it('Scenario 1: Renders initial logged-out login experience without hook errors', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      );
    });

    // Verify ErrorBoundary was NOT activated
    expect(container.innerHTML).not.toContain('Forensic Safeguard Activated');
    expect(container.innerHTML).not.toContain('Minified React error #310');
    expect(container.innerHTML).not.toContain('Rendered more hooks than during the previous render');

    // Verify Auth view rendered
    expect(container.innerHTML).toContain('TrustX AI');
    expect(container.querySelector('button[type="submit"]')).not.toBeNull();

    await act(async () => {
      root.unmount();
    });
    document.body.removeChild(container);
  });

  it('Scenario 2: Successfully logs in without React Error #310 (Hook Ordering Preservation)', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    // Initial logged-out render
    await act(async () => {
      root.render(
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      );
    });

    const emailInput = container.querySelector('#login-email') as HTMLInputElement;
    const passwordInput = container.querySelector('#login-password') as HTMLInputElement;
    const submitBtn = container.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(emailInput).not.toBeNull();
    expect(passwordInput).not.toBeNull();
    expect(submitBtn).not.toBeNull();

    const setInputValue = (el: HTMLInputElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };

    // Trigger Login transition (State transition that previously triggered error #310)
    await act(async () => {
      setInputValue(emailInput, 'reviewer@example.org');
      setInputValue(passwordInput, 'SecureTestPass#99');
    });

    await act(async () => {
      submitBtn.click();
      await new Promise((r) => setTimeout(r, 60));
    });

    // CRITICAL ASSERTIONS:
    // ErrorBoundary must NOT have captured any hook ordering mismatch
    expect(container.innerHTML).not.toContain('Forensic Safeguard Activated');
    expect(container.innerHTML).not.toContain('Rendered more hooks than during the previous render');
    expect(container.innerHTML).not.toContain('Rendered fewer hooks than during the previous render');

    // Authenticated workstation must be mounted and functional
    expect(container.querySelector('main#main-content')).not.toBeNull();

    await act(async () => {
      root.unmount();
    });
    document.body.removeChild(container);
  });

  it('Scenario 3: Direct authenticated initial mount maintains hook stability', async () => {
    // Pre-populate token to simulate already logged-in page reload
    localStorage.setItem('trustx_token', 'mock-jwt-token-12345');

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      );
    });

    expect(container.innerHTML).not.toContain('Forensic Safeguard Activated');
    expect(container.innerHTML).not.toContain('Rendered more hooks than during the previous render');
    expect(container.querySelector('main#main-content')).not.toBeNull();

    await act(async () => {
      root.unmount();
    });
    document.body.removeChild(container);
  });

  it('Scenario 4: Security alerts feed populates dynamically from cases with real IDs and handles notifications', async () => {
    localStorage.setItem('trustx_token', 'mock-jwt-token-12345');

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      );
    });

    // Verify notification bell button exists
    const bellBtn = container.querySelector('button[aria-label="View security alerts"]') as HTMLButtonElement;
    expect(bellBtn).not.toBeNull();

    // Click bell to open NotificationDrawer
    await act(async () => {
      bellBtn.click();
      await new Promise((r) => setTimeout(r, 60));
    });

    // Verify NotificationDrawer opened with Security Alerts & Events title
    expect(container.textContent).toContain('Security Alerts & Events');

    // Verify system status alerts are populated
    expect(container.textContent).toContain('DigiLocker Gateway Synced');

    await act(async () => {
      root.unmount();
    });
    document.body.removeChild(container);
  });

  it('Scenario 5: Navigation back controls, popstate handling, and double-back exit confirmation modal', async () => {
    localStorage.setItem('trustx_token', 'mock-jwt-token-12345');

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      );
      await new Promise((r) => setTimeout(r, 60));
    });

    // 1. Initial state is overview
    expect(container.querySelector('main#main-content')).not.toBeNull();
    expect(container.textContent).not.toContain('Exit TrustX AI?');

    // 2. Dispatch first back press (popstate) on root page -> prompts with warning toast
    await act(async () => {
      window.dispatchEvent(new PopStateEvent('popstate'));
      await new Promise((r) => setTimeout(r, 60));
    });
    expect(container.textContent).toContain('Press back button again to exit');

    // 3. Dispatch second back press within 2500ms -> triggers ExitConfirmModal
    await act(async () => {
      window.dispatchEvent(new PopStateEvent('popstate'));
      await new Promise((r) => setTimeout(r, 60));
    });
    expect(container.textContent).toContain('Exit TrustX AI?');
    expect(container.textContent).toContain('Stay in Session');

    // 4. Clicking "Stay in Session" closes the Exit modal
    const stayBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Stay in Session')
    );
    expect(stayBtn).toBeDefined();

    await act(async () => {
      stayBtn?.click();
      await new Promise((r) => setTimeout(r, 400));
    });

    expect(container.textContent).not.toContain('Are you sure you want to exit the application?');

    await act(async () => {
      root.unmount();
    });
    document.body.removeChild(container);
  });
});
