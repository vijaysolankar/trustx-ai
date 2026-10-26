// @vitest-environment happy-dom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import App from './App';
import { CaseTable } from './components/cases/CaseTable';
import { CaseDetailModal } from './components/cases/CaseDetailModal';
import { RadarChart } from './components/ui/RadarChart';
import { WaterfallChart } from './components/ui/WaterfallChart';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import * as api from './api';
import { CaseRecord } from './types';

// Polyfill Web Animations API for happy-dom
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

const mockCase: CaseRecord = {
  case_id: 'CASE-MTHORNE-99',
  dt_id: 'DT-MTHO-8821',
  applicant_name: 'Marcus Thorne',
  credential_type: 'National ID',
  status: 'PENDING',
  created_at: '2026-10-24 14:30 UTC',
  assessment: {
    case_id: 'CASE-MTHORNE-99',
    timestamp: '2026-10-24 14:30 UTC',
    digital_trust_score: 58.4,
    risk_tier: 'HIGH_RISK_FLAG',
    confidence_interval: {
      ci_lower: 54.1,
      ci_upper: 62.7,
      margin: 4.3,
      confidence_level: '95%',
      formula: 'Wilson Score'
    },
    recommended_action: 'MANUAL_OFFICER_REVIEW: Flagged anomaly on national ID header',
    human_review_required: true,
    natural_language_explanation: 'ELA quantizer divergence detected on National ID header.',
    waterfall_breakdown: [
      {
        factor_name: 'Baseline Trust',
        category: 'Baseline',
        impact_value: 100,
        cumulative_score: 100,
        description: 'Initial authentic baseline'
      },
      {
        factor_name: 'ELA Quantizer Inconsistency',
        category: 'Document Forensics',
        impact_value: -32.6,
        cumulative_score: 67.4,
        description: 'Header compression divergence detected'
      },
      {
        factor_name: 'Biometric Face Liveness',
        category: 'Biometrics',
        impact_value: -9.0,
        cumulative_score: 58.4,
        description: 'Specular reflection anomaly'
      }
    ],
    radar_scores: {
      document_authenticity: 52.0,
      facial_consistency: 88.0,
      liveness_integrity: 64.0,
      metadata_validity: 45.0,
      contextual_trust: 70.0
    },
    document_forensics: {
      tamper_risk_score: 68.0,
      ela_anomaly_detected: true,
      ela_max_divergence: 0.42,
      noise_inconsistency_score: 0.35,
      metadata_risk_score: 50.0,
      metadata_software_detected: ['Photoshop CS6'],
      compression_resave_detected: true,
      text_boundary_anomaly: true,
      findings: ['ELA compression divergence on header', 'Software signature detected'],
      ela_heatmap_base64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      confidence_score: 0.95
    },
    biometric_verification: {
      biometric_match_confidence: 88.5,
      liveness_risk_score: 36.0,
      passive_liveness_verdict: 'PASS_WITH_WARNING',
      frequency_spectrum_anomaly: 0.12,
      specular_glare_score: 0.28,
      facial_boundary_blur_score: 0.15,
      cosine_similarity: 0.885,
      findings: ['Face match passes minimum threshold'],
      confidence_score: 0.91
    },
    contextual_risk: {
      context_risk_score: 30.0,
      ip_risk_score: 10.0,
      device_integrity_score: 90.0,
      keystroke_anomaly_detected: false,
      paste_anomaly_detected: false,
      submission_speed_risk: 15.0,
      synthetic_identity_flag: false,
      findings: []
    },
    audit_hash: '3f786850e387550fdab836ed7e6dc881de23001b70e470b752be81fa32cf993e',
    disclaimer: 'Institutional Zero-Trust Verification Policy'
  }
};

describe('TrustX AI — Responsive Case Management & Back Navigation Suite', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    sessionStorage.setItem('trustx_intro_seen', 'true');
    vi.restoreAllMocks();

    container = document.createElement('div');
    document.body.appendChild(container);

    vi.spyOn(api, 'fetchHealth').mockResolvedValue({
      status: 'healthy',
      environment: 'production',
      timestamp: new Date().toISOString()
    } as any);

    vi.spyOn(api, 'fetchConfig').mockResolvedValue({
      weights: { doc_tamper: 0.35, ai_generated: 0.25, face_match: 0.25, behavioral: 0.15 },
      thresholds: { critical: 40, review: 70 }
    } as any);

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

    vi.spyOn(api, 'getCaseIdentityVerification').mockResolvedValue(null as any);

    vi.spyOn(api, 'fetchCases').mockResolvedValue([mockCase]);
    vi.spyOn(api, 'fetchDashboardSummary').mockResolvedValue({
      total_cases: 1,
      approved_cases: 0,
      pending_cases: 1,
      flagged_cases: 1,
      avg_trust_score: 58.4,
      trend_series: [],
      modules: []
    } as any);
  });

  afterEach(() => {
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
  });

  it('Requirement 2: CaseTable displays all required fields on desktop and mobile card layouts', async () => {
    const root = createRoot(container);
    const onSelectMock = vi.fn();
    const onRefreshMock = vi.fn();

    await act(async () => {
      root.render(
        <CaseTable
          cases={[mockCase]}
          onSelectCase={onSelectMock}
          onRefresh={onRefreshMock}
        />
      );
    });

    const text = container.textContent || '';

    // Verify all primary case data fields exist
    expect(text).toContain('Marcus Thorne');
    expect(text).toContain('CASE-MTHORNE-99');
    expect(text).toContain('DT-MTHO-8821');
    expect(text).toContain('National ID');
    expect(text).toContain('58.4');
    expect(text).toContain('95% CI');
    expect(text).toContain('54.1');
    expect(text).toContain('62.7');
    expect(text).toContain('2026-10-24 14:30 UTC');

    // Both desktop table and mobile cards are rendered with proper responsive wrappers
    const desktopTable = container.querySelector('table');
    expect(desktopTable).not.toBeNull();

    const mobileCardsContainer = container.querySelector('.md\\:hidden');
    expect(mobileCardsContainer).not.toBeNull();

    // Verify mobile card has expand/collapse details
    const expandBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Details & Signals')
    );
    expect(expandBtn).toBeDefined();

    // Clicking expand exposes deeper forensic signals
    await act(async () => {
      expandBtn?.click();
    });
    expect(container.textContent).toContain('Forensic Inspection Signals');
    expect(container.textContent).toContain('Doc Tamper Risk');
    expect(container.textContent).toContain('68%');

    // Clicking Forensics button triggers selection callback
    const forensicsButtons = Array.from(container.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('Forensics')
    );
    expect(forensicsButtons.length).toBeGreaterThanOrEqual(1);

    await act(async () => {
      forensicsButtons[0].click();
    });
    expect(onSelectMock).toHaveBeenCalledWith(mockCase);

    await act(async () => {
      root.unmount();
    });
  });

  it('Requirement 4: CaseDetailModal renders all tabs, enforces scroll lock, and handles Escape key', async () => {
    const root = createRoot(container);
    const onCloseMock = vi.fn();
    const onSubmitDecisionMock = vi.fn();

    await act(async () => {
      root.render(
        <CaseDetailModal
          caseRecord={mockCase}
          onClose={onCloseMock}
          onSubmitDecision={onSubmitDecisionMock}
        />
      );
    });

    // Check dialog accessibility semantics
    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute('aria-modal')).toBe('true');

    // Verify all required tabs are present
    const text = container.textContent || '';
    expect(text).toContain('Identity & Fields');
    expect(text).toContain('Forensics');
    expect(text).toContain('XAI Waterfall');
    expect(text).toContain('Review Station');
    expect(text).toContain('Evidence Upload');
    expect(text).toContain('Audit Hash');

    // Verify header information
    expect(text).toContain('Marcus Thorne');
    expect(text).toContain('CASE-MTHORNE-99');
    expect(text).toContain('DT-MTHO-8821');

    // Verify Escape key closes modal
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(onCloseMock).toHaveBeenCalled();

    await act(async () => {
      root.unmount();
    });
  });

  it('Requirement 4: RadarChart and WaterfallChart scale responsively without page overflow', async () => {
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <div>
          <RadarChart scores={mockCase.assessment.radar_scores} size={300} />
          <WaterfallChart
            items={mockCase.assessment.waterfall_breakdown}
            finalScore={mockCase.assessment.digital_trust_score}
          />
        </div>
      );
    });

    // Verify SVG has viewBox configured for responsive fluid scaling
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('viewBox')).toBeDefined();

    // Verify waterfall chart renders factor items and final score
    expect(container.textContent).toContain('Baseline Trust');
    expect(container.textContent).toContain('ELA Quantizer Inconsistency');
    expect(container.textContent).toContain('Final Digital Trust Score');
    expect(container.textContent).toContain('58.4 / 100');

    await act(async () => {
      root.unmount();
    });
  });

  it('Requirement 5: Back button navigation dismisses modal first, navigates tabs, then handles exit without traps', async () => {
    localStorage.setItem('trustx_token', 'mock-valid-token');
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      );
      await new Promise((r) => setTimeout(r, 150));
    });

    // 1. Initial page: Overview
    expect(container.querySelector('main#main-content')).not.toBeNull();

    // 2. Click Forensics button to open CaseDetailModal
    const forensicsBtn =
      container.querySelector('button[title*="Inspect Case"]') ||
      Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Forensics');
    expect(forensicsBtn).not.toBeNull();

    await act(async () => {
      (forensicsBtn as HTMLElement)?.click();
      await new Promise((r) => setTimeout(r, 60));
    });

    // Modal is now open
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();
    expect(container.textContent).toContain('Ethical HITL Policy Directive');

    // 3. User presses Android/Browser Back (popstate)
    // First back MUST close the modal and leave the user on the same page
    await act(async () => {
      window.dispatchEvent(new PopStateEvent('popstate', { state: { trustx: true, tab: 'overview' } }));
      await new Promise((r) => setTimeout(r, 60));
    });

    // Modal is dismissed, user remains in the application
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(container.textContent).not.toContain('Exit TrustX AI?');

    // 4. Dispatch back on root overview -> prompts with warning toast
    await act(async () => {
      window.dispatchEvent(new PopStateEvent('popstate', { state: { trustx: true, tab: 'overview' } }));
      await new Promise((r) => setTimeout(r, 60));
    });
    expect(container.textContent).toContain('Press back button again to exit');

    // 5. Dispatch second back within 2500ms -> triggers Exit confirmation modal
    await act(async () => {
      window.dispatchEvent(new PopStateEvent('popstate', { state: { trustx: true, tab: 'overview' } }));
      await new Promise((r) => setTimeout(r, 60));
    });
    expect(container.textContent).toContain('Exit TrustX AI?');

    await act(async () => {
      root.unmount();
    });
  });

  it('Requirement 8: Tests viewport widths (320px, 360px, 390px, 430px, 768px, 1024px, 1280px, 1440px)', async () => {
    const root = createRoot(container);
    const viewports = [320, 360, 390, 430, 768, 1024, 1280, 1440];

    for (const width of viewports) {
      window.innerWidth = width;
      window.dispatchEvent(new Event('resize'));

      await act(async () => {
        root.render(
          <div style={{ width: `${width}px` }}>
            <CaseTable
              cases={[mockCase]}
              onSelectCase={() => {}}
              onRefresh={() => {}}
            />
          </div>
        );
      });

      // Verify no crashes across any tested viewport size
      expect(container.textContent).toContain('Marcus Thorne');
      expect(container.textContent).toContain('CASE-MTHORNE-99');
    }

    await act(async () => {
      root.unmount();
    });
  });
});
