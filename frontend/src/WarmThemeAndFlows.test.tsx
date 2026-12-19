// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ThemeProvider } from './context/ThemeContext';
import { ThemeToggle } from './components/ui/ThemeToggle';
import { LoginForm } from './components/auth/LoginForm';
import { VerificationForm } from './components/verification/VerificationForm';
import { CaseTable } from './components/cases/CaseTable';
import { CaseDetailModal } from './components/cases/CaseDetailModal';
import { CaseRecord } from './types';

const TEST_CASE_FIXTURE: CaseRecord = {
  case_id: 'CASE-TEST-0001',
  created_at: '2026-10-15 02:29:31Z',
  applicant_name: 'Test Subject',
  credential_type: 'National ID',
  status: 'PENDING',
  assessment: {
    case_id: 'CASE-TEST-0001',
    timestamp: '2026-10-15 02:29:31Z',
    digital_trust_score: 78.2,
    risk_tier: 'MODERATE_RISK_REVIEW',
    confidence_interval: {
      ci_lower: 73.9,
      ci_upper: 82.5,
      margin: 4.3,
      confidence_level: '95%',
      formula: 'mu +/- 1.96 * SE'
    },
    recommended_action: 'Moderate risk indicators observed. Mandatory human officer review required before verification.',
    human_review_required: true,
    natural_language_explanation: 'TrustX AI test fixture evaluation.',
    waterfall_breakdown: [],
    radar_scores: {
      document_authenticity: 55.7,
      facial_consistency: 13.6,
      liveness_integrity: 90.0,
      metadata_validity: 85.0,
      contextual_trust: 95.0
    },
    document_forensics: {
      tamper_risk_score: 44.3,
      ela_anomaly_detected: false,
      ela_max_divergence: 39.0,
      noise_inconsistency_score: 100.0,
      metadata_risk_score: 15.0,
      metadata_software_detected: [],
      compression_resave_detected: false,
      text_boundary_anomaly: false,
      findings: ['Sensor noise variance test observation'],
      ela_heatmap_base64: null,
      confidence_score: 95.0
    },
    biometric_verification: {
      biometric_match_confidence: 13.6,
      liveness_risk_score: 10.0,
      passive_liveness_verdict: 'Likely Authentic Live Capture',
      frequency_spectrum_anomaly: 3.68,
      specular_glare_score: 0.0,
      facial_boundary_blur_score: 5.0,
      cosine_similarity: 0.302,
      findings: ['Biometric fixture observation'],
      confidence_score: 84.0
    },
    contextual_risk: {
      context_risk_score: 5.0,
      ip_risk_score: 5.0,
      device_integrity_score: 95.0,
      keystroke_anomaly_detected: false,
      paste_anomaly_detected: false,
      submission_speed_risk: 5.0,
      synthetic_identity_flag: false,
      findings: ['Context fixture observation']
    },
    audit_hash: 'test-hash-fixture',
    disclaimer: 'AI-Assisted Assessment Notice'
  },
  reviewer_id: null,
  reviewer_notes: null,
  decision_timestamp: null,
  document_image_url: undefined,
  selfie_image_url: undefined
};
import * as api from './api';
import * as firebaseClient from './firebase';

// Polyfill Web Animations API unconditionally for happy-dom to avoid framer-motion AbortErrors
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

const setNativeInputValue = (el: HTMLInputElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  if (setter) {
    setter.call(el, value);
  } else {
    el.value = value;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
};

describe('TrustX AI — Warm Amber / Terracotta Theme & Multi-Role Flows', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.classList.remove('light', 'dark');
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

  it('defines all exact requested Light & Dark theme color tokens in src/index.css', () => {
    const proc = (globalThis as any).process;
    const fs = proc.getBuiltinModule('node:fs');
    const path = proc.getBuiltinModule('node:path');
    const cssPath = path.resolve(proc.cwd(), 'src/index.css');
    const css: string = fs.readFileSync(cssPath, 'utf8');

    const expectedLightTokens = ['#FFFDF4', '#FEF3C7', '#FCD34D', '#EA580C', '#F59E0B', '#7C2D12'];
    const expectedDarkTokens = ['#2A0E00', '#5A1F00', '#A63A00', '#FF6A00', '#FFB36B', '#FFE2C2'];

    for (const token of [...expectedLightTokens, ...expectedDarkTokens]) {
      expect(css.toUpperCase()).toContain(token.toUpperCase());
    }
  });

  it('header ThemeToggle switches data-theme between light and dark, updates meta theme-color, and persists to localStorage', async () => {
    localStorage.setItem('trustx_theme', 'dark');

    let meta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }

    await act(async () => {
      root.render(
        <ThemeProvider>
          <ThemeToggle variant="compact" />
        </ThemeProvider>
      );
    });

    const btn = container.querySelector('[data-testid="header-theme-toggle"]') as HTMLButtonElement;
    expect(btn).toBeTruthy();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(meta.getAttribute('content')).toBe('#2A0E00');

    await act(async () => {
      btn.click();
    });
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('trustx_theme')).toBe('light');
    expect(meta.getAttribute('content')).toBe('#FFFDF4');

    await act(async () => {
      btn.click();
    });
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('trustx_theme')).toBe('dark');
    expect(meta.getAttribute('content')).toBe('#2A0E00');
  });

  it('LoginForm renders Applicant vs Reviewer role cards and passes selected role on submit', async () => {
    const mockOnSuccess = vi.fn();
    vi.spyOn(api, 'loginUser').mockResolvedValueOnce({
      user: {
        id: 'USR-TEST-APPLICANT',
        email: 'applicant@example.org',
        full_name: 'Applicant User',
        role: 'Applicant',
        badge_id: 'APP-001',
        department: 'Portal Intake',
        created_at: new Date().toISOString(),
        is_active: true,
        last_login: new Date().toISOString()
      },
      access_token: 'mock-jwt-token',
      token_type: 'bearer'
    });

    await act(async () => {
      root.render(
        <LoginForm
          onSuccess={mockOnSuccess}
          onNavigateToSignUp={vi.fn()}
          onNavigateToForgotPassword={vi.fn()}
        />
      );
    });

    const applicantCard = container.querySelector('[data-testid="role-card-applicant"]') as HTMLButtonElement;
    const reviewerCard = container.querySelector('[data-testid="role-card-reviewer"]') as HTMLButtonElement;

    expect(reviewerCard.getAttribute('aria-pressed')).toBe('true');
    expect(applicantCard.getAttribute('aria-pressed')).toBe('false');

    await act(async () => {
      applicantCard.click();
    });

    expect(applicantCard.getAttribute('aria-pressed')).toBe('true');
    expect(reviewerCard.getAttribute('aria-pressed')).toBe('false');

    const emailInput = container.querySelector('#login-email') as HTMLInputElement;
    const passwordInput = container.querySelector('#login-password') as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
    await act(async () => {
      setter?.call(emailInput, 'applicant@example.org');
      emailInput.dispatchEvent(new Event('input', { bubbles: true }));
      setter?.call(passwordInput, 'SecureApplicant#1');
      passwordInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const submitBtn = container.querySelector('button[type="submit"]') as HTMLButtonElement;
    await act(async () => {
      submitBtn.click();
    });

    await vi.waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalledTimes(1);
    });
    expect(mockOnSuccess.mock.calls[0][1]).toBe('applicant');
  });

  it('VerificationForm enforces intake validation errors and accepts drag-and-drop ID and selfie files', async () => {
    await act(async () => {
      root.render(<VerificationForm onAssessmentCompleted={vi.fn()} />);
    });

    const findBtnByText = (pattern: RegExp) =>
      Array.from(container.querySelectorAll('button')).find((b) => pattern.test(b.textContent || ''));

    // Trigger Step 1 validation errors while empty
    const nextStep1Btn = findBtnByText(/Next: Identity Document Evidence/i);
    expect(nextStep1Btn).toBeTruthy();

    await act(async () => {
      nextStep1Btn!.click();
    });

    expect(container.querySelectorAll('[role="alert"]').length).toBeGreaterThanOrEqual(4);

    // Populate Step 1 fields & statutory consent
    const nameInput = container.querySelector('#intake-applicant-name') as HTMLInputElement;
    const dobInput = container.querySelector('#intake-dob') as HTMLInputElement;
    const docNumInput = container.querySelector('#intake-doc-number') as HTMLInputElement;
    const consentInput = container.querySelector('#consentCheck') as HTMLInputElement;

    await act(async () => {
      setNativeInputValue(nameInput, 'Elena Vance');
      setNativeInputValue(dobInput, '1992-05-14');
      setNativeInputValue(docNumInput, 'IND-8842-9910');
      consentInput.click();
    });

    await act(async () => {
      findBtnByText(/Next: Identity Document Evidence/i)!.click();
    });

    // Step 2 ID dropzone + missing upload validation
    const docDropzone = container.querySelector('[data-testid="doc-upload-dropzone"]') as HTMLDivElement;
    expect(docDropzone).toBeTruthy();

    await act(async () => {
      findBtnByText(/Next: Live Selfie & Liveness/i)!.click();
    });
    expect(container.querySelectorAll('[role="alert"]').length).toBeGreaterThanOrEqual(1);

    // Drag-and-drop image into primary ID dropzone
    const idFile = new File(['mock-id-bytes'], 'national_id.png', { type: 'image/png' });
    await act(async () => {
      const dropEvt = new Event('drop', { bubbles: true, cancelable: true }) as any;
      dropEvt.dataTransfer = { files: [idFile] };
      docDropzone.dispatchEvent(dropEvt);
    });

    await vi.waitFor(() => {
      expect(container.querySelector('img[alt="Primary credential preview"]')).toBeTruthy();
    });

    await act(async () => {
      findBtnByText(/Next: Live Selfie & Liveness/i)!.click();
    });

    // Step 3 Selfie dropzone accepts drag-and-drop image and renders preview
    const selfieDropzone = container.querySelector('[data-testid="selfie-upload-dropzone"]') as HTMLDivElement;
    expect(selfieDropzone).toBeTruthy();

    const selfieFile = new File(['mock-selfie-bytes'], 'selfie.jpg', { type: 'image/jpeg' });
    await act(async () => {
      const dropEvt = new Event('drop', { bubbles: true, cancelable: true }) as any;
      dropEvt.dataTransfer = { files: [selfieFile] };
      selfieDropzone.dispatchEvent(dropEvt);
    });

    await vi.waitFor(() => {
      expect(container.querySelector('img[alt="Selfie preview"]')).toBeTruthy();
    });
  });

  it('CaseTable renders CONSISTENT_LOW_RISK, FLAGGED_REVIEW_REQUIRED, and INCOMPLETE_REVIEW_REQUIRED pills and filters cleanly', async () => {
    const baseCase = TEST_CASE_FIXTURE;
    const queueCases: CaseRecord[] = [
      {
        ...baseCase,
        case_id: 'CASE-CONSISTENT-01',
        applicant_name: 'Aria Consistent',
        status: 'APPROVED',
        assessment: {
          ...baseCase.assessment,
          digital_trust_score: 91.5,
          risk_tier: 'LOW_RISK_FAST_TRACK',
          human_review_required: false
        }
      },
      {
        ...baseCase,
        case_id: 'CASE-FLAGGED-02',
        applicant_name: 'Victor Flagged',
        status: 'PENDING',
        assessment: {
          ...baseCase.assessment,
          digital_trust_score: 42.0,
          risk_tier: 'HIGH_RISK_FLAG',
          human_review_required: true
        }
      },
      {
        ...baseCase,
        case_id: 'CASE-INCOMPLETE-03',
        applicant_name: 'Nora Incomplete',
        status: 'REQUEST_ADDITIONAL_EVIDENCE',
        assessment: {
          ...baseCase.assessment,
          digital_trust_score: 64.0,
          risk_tier: 'MODERATE_RISK_REVIEW',
          human_review_required: true
        }
      }
    ];

    await act(async () => {
      root.render(
        <CaseTable
          cases={queueCases}
          onSelectCase={vi.fn()}
          onRefresh={vi.fn()}
        />
      );
    });

    expect(container.querySelector('[data-status-pill="CONSISTENT_LOW_RISK"]')).toBeTruthy();
    expect(container.querySelector('[data-status-pill="FLAGGED_REVIEW_REQUIRED"]')).toBeTruthy();
    expect(container.querySelector('[data-status-pill="INCOMPLETE_REVIEW_REQUIRED"]')).toBeTruthy();

    const incompleteFilterBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('INCOMPLETE_REVIEW_REQUIRED')
    );
    expect(incompleteFilterBtn).toBeTruthy();

    await act(async () => {
      incompleteFilterBtn!.click();
    });

    expect(container.textContent).toContain('Nora Incomplete');
    expect(container.textContent).not.toContain('Aria Consistent');
    expect(container.textContent).not.toContain('Victor Flagged');
  });

  it('CaseDetailModal displays OCR comparison diff table, forensic advisory, biometric similarity, remarks form, and Audit Trail timeline', async () => {
    vi.spyOn(api, 'fetchAuditChain').mockResolvedValueOnce([]);
    const sampleCase = TEST_CASE_FIXTURE;

    await act(async () => {
      root.render(
        <CaseDetailModal
          caseRecord={sampleCase}
          onClose={vi.fn()}
          onSubmitDecision={vi.fn()}
        />
      );
    });

    expect(container.querySelector('[data-testid="forensic-advisory-card"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="biometric-similarity-card"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="ocr-comparison-table"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="reviewer-remarks-card"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="audit-trail-timeline"]')).toBeTruthy();
    expect(container.textContent).toContain('UNAVAILABLE');
  });

  it('loginUser authenticates via Firebase Auth cleanly and rejects invalid credentials with zero demo-credential bypass', async () => {
    vi.spyOn(firebaseClient, 'syncUserProfileToFirestore').mockResolvedValue({ success: true, id: 'uid-real-01' });

    const signInSpy = vi.spyOn(firebaseClient, 'signInFirebaseEmail').mockResolvedValueOnce({
      success: true,
      uid: 'uid-real-01',
      email: 'reviewer@example.org',
      displayName: 'Verified Officer',
      emailVerified: true,
      idToken: 'firebase-id-token-real-01'
    });

    const loginResult = await api.loginUser('reviewer@example.org', 'ValidStrongPass!9', true);
    expect(loginResult.user.email).toBe('reviewer@example.org');
    expect(loginResult.access_token).toBe('firebase-id-token-real-01');
    expect(loginResult.access_token).not.toContain('workstation');

    signInSpy.mockResolvedValueOnce({
      success: false,
      code: 'auth/invalid-credential',
      error: 'Firebase: Error (auth/invalid-credential).'
    });

    await expect(api.loginUser('unknown.user@example.org', 'BadPass123!', false)).rejects.toThrow(
      /Invalid email address or password/i
    );
  });
});
