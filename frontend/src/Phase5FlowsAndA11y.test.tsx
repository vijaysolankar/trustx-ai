// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ApplicantVerificationWizard } from './components/applicant/ApplicantVerificationWizard';
import { CaseDetailModal } from './components/cases/CaseDetailModal';
import * as api from './api';
import * as ocrEngine from './utils/ocrEngine';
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

function setInputValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) {
    setter.call(el, value);
  } else {
    el.value = value;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('Phase 5: End-to-End Wizard & Case Review Decision Flows', () => {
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

  it('completes the 4-step ApplicantVerificationWizard flow end-to-end and renders status timeline', async () => {
    const onSubmitted = vi.fn();

    vi.spyOn(ocrEngine, 'runDocumentOcrPipeline').mockResolvedValue({
      ocrResult: {
        fileKind: 'image',
        mimeType: 'image/jpeg',
        language: 'eng',
        fullText: 'PRIYA SHARMA DOB 1995-05-20 DOC-772910',
        characterCount: 38,
        wordCount: 5,
        confidence: 92,
        totalPages: 1,
        pages: [],
        lowConfidenceTokens: [],
        isHandwritingSuspected: false,
        hasLowConfidenceWarning: false,
        warnings: [],
        previewUrls: [],
        engineName: 'Test OCR',
      },
      understanding: {
        documentType: 'National ID',
        summary: 'Valid credential extracted',
        detectedFields: { applicant_name: 'Priya Sharma' },
        warnings: [],
      } as any,
    });

    vi.spyOn(api, 'submitApplicantVerification').mockResolvedValue({
      application_id: 'APP-E2E-1',
      tid: 'TX-2026-9911',
      token_id: 'tok_verified_e2e_1',
      applicant_name: 'Priya Sharma',
      credential_type: 'Aadhaar Card',
      status: 'Under Review',
      consent_given: true,
      selfie_liveness_status: 'Live Capture Passed',
      certificate_eligible: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    } as any);

    await act(async () => {
      root.render(
        <ApplicantVerificationWizard
          applicantNameDefault="Priya Sharma"
          applicantEmailDefault="priya@example.org"
          onSubmitted={onSubmitted}
        />
      );
    });

    // Step 1: Personal Info & Consent
    const dobInput = container.querySelector('#app-dob') as HTMLInputElement;
    const docNumInput = container.querySelector('#app-doc-number') as HTMLInputElement;
    const consentInput = container.querySelector('#app-consent-check') as HTMLInputElement;
    expect(dobInput).toBeTruthy();
    expect(docNumInput).toBeTruthy();
    expect(consentInput).toBeTruthy();

    await act(async () => {
      setInputValue(dobInput, '1995-05-20');
      setInputValue(docNumInput, '4123-5678-9012');
      consentInput.click();
    });

    const nextToDocBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Next: Upload Document')
    ) as HTMLButtonElement;
    await act(async () => {
      nextToDocBtn.click();
    });

    // Step 2: Upload primary document
    const docInput = container.querySelector('input[type="file"][accept*=".pdf"]') as HTMLInputElement;
    expect(docInput).toBeTruthy();
    const fakeDoc = new File(['%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'], 'credential.pdf', {
      type: 'application/pdf',
    });
    await act(async () => {
      Object.defineProperty(docInput, 'files', { value: [fakeDoc], configurable: true });
      docInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });

    const nextToSelfieBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Next: Selfie')
    ) as HTMLButtonElement;
    await act(async () => {
      nextToSelfieBtn.click();
    });

    // Step 3: Upload selfie
    const selfieInput = container.querySelector('input[type="file"][accept="image/*"]') as HTMLInputElement;
    expect(selfieInput).toBeTruthy();
    const fakeSelfie = new File(['\xff\xd8\xff\xe0selfie'], 'selfie.jpg', { type: 'image/jpeg' });
    await act(async () => {
      Object.defineProperty(selfieInput, 'files', { value: [fakeSelfie], configurable: true });
      selfieInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const nextToReviewBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Next: Review')
    ) as HTMLButtonElement;
    await act(async () => {
      nextToReviewBtn.click();
    });

    // Step 4: Submit
    const submitBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Submit Verification Request')
    ) as HTMLButtonElement;
    expect(submitBtn).toBeTruthy();
    await act(async () => {
      submitBtn.click();
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(api.submitApplicantVerification).toHaveBeenCalledTimes(1);
    expect(onSubmitted).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('TX-2026-9911');
    expect(container.textContent).toContain('Under Human Review');
  });

  it('requires rationale on CaseDetailModal sticky decision bar and submits two-step approval', async () => {
    const onSubmitDecision = vi.fn().mockResolvedValue(undefined);
    const mockCase: CaseRecord = {
      case_id: 'CASE-REV-99',
      dt_id: 'DT-REV-99',
      created_at: '2026-10-10T00:00:00Z',
      applicant_name: 'Neha Verma',
      credential_type: 'Passport',
      status: 'PENDING',
      assessment: {
        case_id: 'CASE-REV-99',
        timestamp: '2026-10-10T00:00:00Z',
        digital_trust_score: 91.2,
        risk_tier: 'LOW_RISK_FAST_TRACK',
        recommended_action: 'All signals passed; verify manually.',
        human_review_required: false,
        confidence_interval: { ci_lower: 88.0, ci_upper: 94.4, margin: 3.2, confidence_level: '95%', formula: 'Wilson Score' },
        natural_language_explanation: 'Strong face similarity and clear document signals.',
        waterfall_breakdown: [],
        radar_scores: {
          document_authenticity: 92,
          facial_consistency: 94,
          liveness_integrity: 90,
          metadata_validity: 88,
          contextual_trust: 91,
        },
        document_forensics: {
          tamper_risk_score: 9,
          ela_anomaly_detected: false,
          ela_max_divergence: 1.5,
          noise_inconsistency_score: 2.1,
          metadata_risk_score: 4,
          metadata_software_detected: [],
          compression_resave_detected: false,
          text_boundary_anomaly: false,
          findings: ['Original sensor compression'],
          confidence_score: 94,
        },
        biometric_verification: {
          biometric_match_confidence: 95,
          liveness_risk_score: 8,
          passive_liveness_verdict: 'Real Live Capture',
          frequency_spectrum_anomaly: 3,
          specular_glare_score: 2,
          facial_boundary_blur_score: 2,
          cosine_similarity: 0.95,
          findings: ['Live capture'],
          confidence_score: 95,
        },
        contextual_risk: {
          context_risk_score: 9,
          ip_risk_score: 5,
          device_integrity_score: 95,
          keystroke_anomaly_detected: false,
          paste_anomaly_detected: false,
          submission_speed_risk: 5,
          synthetic_identity_flag: false,
          findings: [],
        },
        audit_hash: 'fedcba9876543210',
        disclaimer: 'Advisory only.',
      },
    };

    await act(async () => {
      root.render(<CaseDetailModal caseRecord={mockCase} onClose={() => {}} onSubmitDecision={onSubmitDecision} />);
    });

    const stickyBar = container.querySelector('[data-testid="sticky-decision-bar"]') as HTMLElement;
    expect(stickyBar).toBeTruthy();
    const reasonInput = stickyBar.querySelector('#sticky-decision-reason') as HTMLInputElement;
    expect(reasonInput).toBeTruthy();

    // Open SplitConfirm decision options, then try clicking Approve with empty reason -> must block
    const decideBtn = Array.from(stickyBar.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Decide')
    ) as HTMLButtonElement;
    expect(decideBtn).toBeTruthy();
    await act(async () => {
      decideBtn.click();
    });

    const approveBtn1 = Array.from(stickyBar.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Approve'
    ) as HTMLButtonElement;
    expect(approveBtn1).toBeTruthy();
    await act(async () => {
      approveBtn1.click();
    });
    expect(onSubmitDecision).not.toHaveBeenCalled();

    // Provide rationale -> Approve -> Confirm Decision
    await act(async () => {
      setInputValue(reasonInput, 'Cross-checked passport MRZ and live portrait match cleanly.');
    });

    const approveBtn2 = Array.from(stickyBar.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Approve'
    ) as HTMLButtonElement;
    await act(async () => {
      approveBtn2.click();
    });

    const confirmBtn = Array.from(stickyBar.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Confirm Decision')
    ) as HTMLButtonElement;
    expect(confirmBtn).toBeTruthy();

    await act(async () => {
      confirmBtn.click();
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(onSubmitDecision).toHaveBeenCalledWith(
      'CASE-REV-99',
      'APPROVED',
      expect.any(String),
      'Cross-checked passport MRZ and live portrait match cleanly.'
    );
  });
});
