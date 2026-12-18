// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ThemeProvider } from './context/ThemeContext';
import { PublicVerifyView } from './components/applicant/PublicVerifyView';
import { OfficerEmailsPanel } from './components/cases/OfficerEmailsPanel';
import { OfficerVerificationsPanel } from './components/cases/OfficerVerificationsPanel';
import * as api from './api';
import * as firebaseClient from './firebase';
import { EmailOutboxItem, OfficerVerificationRecord } from './types';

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

const VERIFIED_APP: OfficerVerificationRecord = {
  application_id: 'APP-2026-8899',
  case_id: 'CASE-APP-8899',
  tid: 'TID-2026-CCDD8899',
  token_id: 'VTOK-8899-7766-5544',
  applicant_uid: 'USR-APP-88',
  applicant_name: 'Rohan Deshmukh',
  applicant_email: 'rohan@trustx-test.org',
  credential_type: 'Passport',
  document_number_masked: '****4455',
  consent_given: true,
  status: 'Verified',
  document_verification_status: 'Document Verified',
  selfie_liveness_status: 'Real Human Verified',
  reviewer_status: 'Approved by Officer',
  ocr_summary: { consistency_verdict: 'Match Confirmed', overall_field_match_rate: 100 },
  consistency_checks: [],
  certificate_id: 'CERT-2026-CCDD8899',
  certificate_eligible: true,
  certificate_issued_at: '2026-12-11T10:00:00Z',
  certificate_hash: 'abc123def456',
  created_at: '2026-12-11T09:00:00Z',
  updated_at: '2026-12-11T10:00:00Z',
  verified_at: '2026-12-11T10:00:00Z'
};

const PENDING_EMAIL: EmailOutboxItem = {
  email_id: 'EML-0001',
  event_type: 'verification_approved',
  recipient_email: 'rohan@trustx-test.org',
  applicant_name: 'Rohan Deshmukh',
  tid: 'TID-2026-CCDD8899',
  application_id: 'APP-2026-8899',
  verification_status: 'Verified',
  subject: 'TrustX AI – Identity Verification Approved',
  html_body: '<html><body><div>TrustX AI Letterhead</div></body></html>',
  text_body: 'TrustX AI Approved',
  delivery_status: 'delivery_pending',
  delivery_detail: 'Delivery pending: SMTP_HOST not configured',
  delivery_attempts: 1,
  last_error: null,
  sent_at: '2026-12-11 10:00:00Z'
};

async function flushMicrotasks(rounds: number = 4) {
  for (let i = 0; i < rounds; i++) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

describe('TrustX AI Final Integration & Release Readiness UI', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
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

  it('renders PublicVerifyView cleanly in embedded mode without a duplicate nested shell header', async () => {
    await act(async () => {
      root.render(
        <ThemeProvider>
          <PublicVerifyView embedded={true} />
        </ThemeProvider>
      );
    });
    await flushMicrotasks();

    expect(container.querySelector('.min-h-\\[100dvh\\]')).toBeNull();
    expect(container.textContent).toContain('TrustX AI Public Credential');
  });

  it('displays Official Emails outbox pending queue and invokes retry endpoint for officers', async () => {
    vi.spyOn(api, 'fetchOfficerEmails').mockResolvedValue({
      emails: [PENDING_EMAIL],
      count: 1,
      smtp_configured: false
    });
    const retrySpy = vi.spyOn(api, 'retryOfficerEmails').mockResolvedValue({
      smtp_configured: true,
      attempted: 1,
      sent: 1,
      failed: 0,
      pending_remaining: 0,
      message: 'Retried 1 email(s): 1 delivered, 0 failed.'
    });
    const notifySpy = vi.fn();

    await act(async () => {
      root.render(
        <ThemeProvider>
          <OfficerEmailsPanel onNotify={notifySpy} />
        </ThemeProvider>
      );
    });
    await flushMicrotasks();

    expect(container.querySelector('[data-testid="officer-smtp-pending-banner"]')).not.toBeNull();
    expect(container.textContent).toContain('delivery_pending');
    expect(container.textContent).toContain('Rohan Deshmukh');

    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Retry Pending')
    );
    expect(retryBtn).toBeDefined();

    await act(async () => {
      retryBtn!.click();
    });
    await flushMicrotasks();

    expect(retrySpy).toHaveBeenCalledTimes(1);
    expect(notifySpy).toHaveBeenCalledWith(
      'success',
      'Email Delivery Retried',
      expect.stringContaining('1 delivered')
    );
  });

  it('supports Officer Certificate PDF inspection and Certificate Revocation with reason validation', async () => {
    vi.spyOn(firebaseClient, 'subscribeToOfficerVerifications').mockImplementation(() => () => {});
    vi.spyOn(api, 'fetchOfficerVerifications').mockResolvedValue([VERIFIED_APP]);
    const revokeSpy = vi.spyOn(api, 'revokeOfficerVerification').mockResolvedValue({
      ...VERIFIED_APP,
      status: 'Rejected',
      certificate_eligible: false
    });
    const notifySpy = vi.fn();

    await act(async () => {
      root.render(
        <ThemeProvider>
          <OfficerVerificationsPanel onNotify={notifySpy} />
        </ThemeProvider>
      );
    });
    await flushMicrotasks();

    expect(container.textContent).toContain('Download Certificate PDF');
    expect(container.textContent).toContain('Revoke Certificate');

    const feedbackInput = container.querySelector(
      'input[placeholder*="Please re-upload"]'
    ) as HTMLInputElement;
    expect(feedbackInput).not.toBeNull();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(feedbackInput, 'Credential invalidated by authority.');
      feedbackInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const revokeBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Revoke Certificate')
    );
    expect(revokeBtn).toBeDefined();

    await act(async () => {
      revokeBtn!.click();
    });
    await flushMicrotasks();

    expect(revokeSpy).toHaveBeenCalledWith('APP-2026-8899', {
      reason: 'Credential invalidated by authority.',
      internal_reviewer_notes: undefined
    });
    expect(notifySpy).toHaveBeenCalledWith(
      'warning',
      'Certificate Revoked',
      expect.stringContaining('has been revoked')
    );
  });
});
