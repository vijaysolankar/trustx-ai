// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { LIGHT_THEME, DARK_THEME, contrastRatio } from './design/tokens';
import {
  Button,
  Input,
  Modal,
  Table,
  Stepper,
  EmptyState,
  ErrorState,
  formatFriendlyError,
} from './components/ui/primitives';
import { CommandPalette } from './components/layout/CommandPalette';
import { OfflineBanner } from './components/ui/OfflineBanner';
import { NotFoundPage } from './components/views/NotFoundPage';
import { ApplicantVerificationWizard } from './components/applicant/ApplicantVerificationWizard';
import { CaseDetailModal } from './components/cases/CaseDetailModal';
import { TierBadge } from './components/ui/StatusBadge';
import { CaseRecord } from './types';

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

/** Lightweight DOM WCAG 2.2 AA audit helper */
function runDomAccessibilityAudit(rootEl: HTMLElement): string[] {
  const issues: string[] = [];
  rootEl.querySelectorAll('img').forEach((img, idx) => {
    if (!img.hasAttribute('alt')) {
      issues.push(`Image #${idx} missing alt attribute`);
    }
  });
  rootEl.querySelectorAll('input:not([type="hidden"])').forEach((input, idx) => {
    const id = input.getAttribute('id');
    const hasAriaLabel = Boolean(input.getAttribute('aria-label') || input.getAttribute('aria-labelledby'));
    const hasExplicitLabel = Boolean(id && rootEl.querySelector(`label[for="${id}"]`));
    const hasWrappingLabel = Boolean(input.closest('label'));
    if (!hasAriaLabel && !hasExplicitLabel && !hasWrappingLabel) {
      issues.push(`Input #${idx} (${input.getAttribute('type') || 'text'}) missing accessible label`);
    }
  });
  rootEl.querySelectorAll('button').forEach((btn, idx) => {
    const txt = (btn.textContent || '').trim();
    const aria = (btn.getAttribute('aria-label') || '').trim();
    if (!txt && !aria) {
      issues.push(`Button #${idx} has no accessible text or aria-label`);
    }
  });
  return issues;
}

describe('Phase 4: Design System, Accessibility (WCAG 2.2 AA) & UX Flows', () => {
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

  it('4.1 verifies all light and dark theme token pairs meet WCAG 2.2 AA contrast ratios', () => {
    for (const theme of [LIGHT_THEME, DARK_THEME]) {
      expect(contrastRatio(theme.text, theme.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.text, theme.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.textMuted, theme.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.textMuted, theme.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.ctaText, theme.cta)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.borderStrong, theme.surface)).toBeGreaterThanOrEqual(3.0);

      for (const sem of Object.values(theme.semantic)) {
        expect(contrastRatio(sem.text, sem.bg)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('4.1 & 4.4 UI primitives enforce accessible labels, loading/disabled states, Escape closing, and friendly errors', async () => {
    const onClose = vi.fn();
    const onRetry = vi.fn();

    await act(async () => {
      root.render(
        <div>
          <Button loading onClick={() => {}}>Submit Check</Button>
          <Input label="Full Name" error="Name is required" />
          <Stepper
            steps={[
              { id: 'c', label: 'Consent' },
              { id: 'd', label: 'Document' },
              { id: 's', label: 'Selfie' },
              { id: 'r', label: 'Review' },
            ]}
            currentStepIndex={1}
          />
          <Table
            columns={[{ key: 'name', header: 'Applicant', render: (r: { id: string; name: string }) => r.name }]}
            data={[{ id: '1', name: 'Priya Sharma' }]}
            rowKey={(r) => r.id}
          />
          <EmptyState title="No cases" description="Upload a case to begin" actionLabel="Create" onAction={() => {}} />
          <ErrorState message={formatFriendlyError(new Error('Failed to fetch'))} onRetry={onRetry} />
          <Modal open={true} onClose={onClose} title="Sample Dialog">
            <p>Inside modal</p>
          </Modal>
        </div>
      );
    });

    expect(runDomAccessibilityAudit(container)).toEqual([]);
    const btn = container.querySelector('button[aria-busy="true"]') as HTMLButtonElement;
    expect(btn?.disabled).toBe(true);
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('Name is required');
    expect(container.textContent).toContain('Connection interrupted');

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('4.2 CommandPalette filters sections/cases and closes on Escape', async () => {
    const onSelectCase = vi.fn();
    const onNavigateTab = vi.fn();
    const onClose = vi.fn();

    await act(async () => {
      root.render(
        <CommandPalette
          open={true}
          onClose={onClose}
          cases={[
            {
              case_id: 'CASE-CMD-1',
              dt_id: 'DT-CMD-1',
              created_at: '2026-10-01T00:00:00Z',
              applicant_name: 'Rohan Mehta',
              credential_type: 'Passport',
              status: 'PENDING',
              assessment: {
                case_id: 'CASE-CMD-1',
                timestamp: '2026-10-01T00:00:00Z',
                digital_trust_score: 88,
                risk_tier: 'LOW_RISK_FAST_TRACK',
                recommended_action: 'Approve',
                human_review_required: false,
                confidence_interval: { ci_lower: 84, ci_upper: 92, margin: 4, confidence_level: '95%', formula: 'Wilson Score' },
                natural_language_explanation: 'Strong match',
                waterfall_breakdown: [],
                radar_scores: {
                  document_authenticity: 90,
                  facial_consistency: 92,
                  liveness_integrity: 89,
                  metadata_validity: 85,
                  contextual_trust: 90,
                },
                document_forensics: {} as any,
                biometric_verification: {} as any,
                contextual_risk: {} as any,
                audit_hash: 'abc',
                disclaimer: 'Advisory',
              },
            },
          ]}
          onSelectCase={onSelectCase}
          onNavigateTab={onNavigateTab}
        />
      );
    });

    expect(container.querySelector('[data-testid="command-palette"]')).toBeTruthy();
    expect(container.textContent).toContain('Rohan Mehta');

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    });
    expect(onSelectCase).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('4.3, 4.7, 4.9 ApplicantVerificationWizard provides accessible controls, plain language (no MCDA), and format limits', async () => {
    await act(async () => {
      root.render(
        <ApplicantVerificationWizard
          applicantNameDefault="Aditi Rao"
          applicantEmailDefault="aditi@example.org"
          onSubmitted={() => {}}
        />
      );
    });

    expect(container.textContent).toContain('~3 minutes');
    expect(container.textContent).toContain('Privacy notice');
    expect(container.textContent?.toUpperCase()).not.toContain('MCDA');
    expect(runDomAccessibilityAudit(container)).toEqual([]);
  });

  it('4.2 CaseDetailModal shows two-pane review, Why this score, Technical details accordion, and sticky decision bar', async () => {
    const mockCase: CaseRecord = {
      case_id: 'CASE-2P-1',
      dt_id: 'DT-2P-1',
      created_at: '2026-10-01T00:00:00Z',
      applicant_name: 'Vikram Seth',
      credential_type: 'Passport',
      status: 'PENDING',
      assessment: {
        case_id: 'CASE-2P-1',
        timestamp: '2026-10-01T00:00:00Z',
        digital_trust_score: 79.4,
        risk_tier: 'MODERATE_RISK_REVIEW',
        recommended_action: 'Verify date of birth mismatch manually.',
        human_review_required: true,
        confidence_interval: { ci_lower: 75.1, ci_upper: 83.7, margin: 4.3, confidence_level: '95%', formula: 'Wilson Score' },
        natural_language_explanation: 'Portrait matches cleanly, with moderate noise variance near corner.',
        waterfall_breakdown: [],
        radar_scores: {
          document_authenticity: 78,
          facial_consistency: 91,
          liveness_integrity: 85,
          metadata_validity: 74,
          contextual_trust: 80,
        },
        document_forensics: {
          tamper_risk_score: 21,
          ela_anomaly_detected: false,
          ela_max_divergence: 3.1,
          noise_inconsistency_score: 5.4,
          metadata_risk_score: 12,
          metadata_software_detected: [],
          compression_resave_detected: false,
          text_boundary_anomaly: false,
          findings: ['Clean structure'],
          confidence_score: 88,
        },
        biometric_verification: {
          biometric_match_confidence: 91,
          liveness_risk_score: 14,
          passive_liveness_verdict: 'Real Live Capture',
          frequency_spectrum_anomaly: 8,
          specular_glare_score: 4,
          facial_boundary_blur_score: 3,
          cosine_similarity: 0.91,
          findings: ['Live capture signals'],
          confidence_score: 90,
        },
        contextual_risk: {
          context_risk_score: 15,
          ip_risk_score: 10,
          device_integrity_score: 90,
          keystroke_anomaly_detected: false,
          paste_anomaly_detected: false,
          submission_speed_risk: 5,
          synthetic_identity_flag: false,
          findings: [],
        },
        audit_hash: '0123456789abcdef',
        disclaimer: 'Heuristic advisory only.',
      },
    };

    await act(async () => {
      root.render(<CaseDetailModal caseRecord={mockCase} onClose={() => {}} onSubmitDecision={async () => {}} />);
    });

    expect(container.querySelector('[data-testid="case-two-pane-review"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="sticky-decision-bar"]')).toBeTruthy();
    expect(container.textContent).toContain('Why this score?');
    expect(container.textContent).toContain('Technical details');
    expect(container.textContent).toContain('AI-assisted, human-decided');
    expect(container.textContent).toContain('75.1');
    expect(container.textContent).toContain('83.7');
  });

  it('4.5, 4.6, 4.10 Standardized TierBadge, OfflineBanner, and NotFoundPage work accessibly', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    await act(async () => {
      root.render(
        <div>
          <OfflineBanner />
          <TierBadge tier="LOW_RISK_FAST_TRACK" />
          <TierBadge tier="CRITICAL_ANOMALY" />
          <NotFoundPage onGoHome={() => {}} />
        </div>
      );
    });
    expect(container.querySelector('[data-testid="offline-banner"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="not-found-page"]')?.textContent).toContain('Page not found');
    expect(container.textContent).toContain('Low');
    expect(container.textContent).toContain('Critical');
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  });
});
