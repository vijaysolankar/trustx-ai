// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import App from './App';
import { ThemeProvider } from './context/ThemeContext';
import { ApplicantPortal } from './components/applicant/ApplicantPortal';
import { PublicVerifyView } from './components/applicant/PublicVerifyView';
import * as api from './api';
import * as firebaseClient from './firebase';
import { ApplicantVerificationRecord, UserProfile } from './types';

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

const APPLICANT_PROFILE: UserProfile = {
  name: 'Ananya Verma',
  email: 'ananya.verma@trustx-test.org',
  role: 'Applicant',
  badgeId: 'APP-001122',
  department: 'Applicant Identity Portal',
  lastLogin: '2026-12-11T05:00:00Z',
  tid: 'TID-2026-AABB1122'
};

const UNDER_REVIEW_RECORD: ApplicantVerificationRecord = {
  application_id: 'APP-2026-0001',
  case_id: 'CASE-APP-01',
  tid: 'TID-2026-AABB1122',
  token_id: 'VTOK-1122-3344-5566',
  applicant_uid: 'USR-APP-01',
  applicant_name: 'Ananya Verma',
  applicant_email: 'ananya.verma@trustx-test.org',
  date_of_birth: '1996-08-14',
  gender: 'Female',
  phone: '+91 9876543210',
  nationality: 'Indian',
  credential_type: 'Aadhaar Card',
  document_number_masked: '********9012',
  consent_given: true,
  consent_timestamp: '2026-12-11T06:00:00Z',
  status: 'Under Review',
  document_verification_status: 'Document Check Complete (Consistent)',
  selfie_liveness_status: 'Liveness & Face Match Checked',
  reviewer_status: 'Pending Officer Review',
  applicant_feedback: null,
  ocr_summary: {
    document_authenticity_verdict: 'Consistent',
    consistency_verdict: 'Match Confirmed',
    overall_field_match_rate: 96.0
  },
  consistency_checks: [
    {
      field_name: 'full_name',
      expected_value: 'Ananya Verma',
      observed_value: 'Ananya Verma',
      match_status: 'MATCH',
      explanation: 'Extracted document name matches applicant record.'
    }
  ],
  certificate_id: null,
  certificate_eligible: false,
  certificate_issued_at: null,
  certificate_hash: null,
  submitted_at: '2026-12-11T06:01:00Z',
  created_at: '2026-12-11T05:59:00Z',
  updated_at: '2026-12-11T06:01:00Z',
  verified_at: null
};

describe('TrustX AI — Applicant Portal Separation, Real States & Public Verification', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
    (window as any).happyDOM?.setURL('http://localhost:3000/');
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('Applicant session renders ApplicantPortal only, blocks officer URL path, and never fetches officer queues', async () => {
    (window as any).happyDOM?.setURL('http://localhost:3000/officer');
    localStorage.setItem('trustx_token', 'applicant-jwt-token');
    localStorage.setItem(
      'trustx_user',
      JSON.stringify({
        id: 'USR-APP-01',
        email: 'ananya.verma@trustx-test.org',
        full_name: 'Ananya Verma',
        role: 'Applicant',
        badge_id: 'APP-001122',
        department: 'Applicant Identity Portal',
        tid: 'TID-2026-AABB1122',
        created_at: '2026-12-11T05:00:00Z',
        is_active: true
      })
    );

    vi.spyOn(api, 'fetchHealth').mockResolvedValue({
      status: 'healthy',
      backend_healthy: true,
      environment: 'test',
      timestamp: '2026-12-11T06:00:00Z'
    } as any);
    vi.spyOn(api, 'getCurrentUser').mockResolvedValue({
      id: 'USR-APP-01',
      email: 'ananya.verma@trustx-test.org',
      full_name: 'Ananya Verma',
      role: 'Applicant',
      badge_id: 'APP-001122',
      department: 'Applicant Identity Portal',
      tid: 'TID-2026-AABB1122',
      created_at: '2026-12-11T05:00:00Z',
      is_active: true
    } as any);
    const fetchCasesSpy = vi.spyOn(api, 'fetchCases').mockResolvedValue([]);
    const fetchConfigSpy = vi.spyOn(api, 'fetchConfig').mockResolvedValue({} as any);
    vi.spyOn(api, 'fetchMyVerifications').mockResolvedValue([]);
    vi.spyOn(api, 'fetchMyEmails').mockResolvedValue({ emails: [], count: 0, smtp_configured: false });
    vi.spyOn(firebaseClient, 'subscribeToApplicantVerifications').mockImplementation(() => () => {});

    await act(async () => {
      root.render(<App />);
    });

    await vi.waitFor(() => {
      expect(container.querySelector('[data-testid="applicant-portal-shell"]')).toBeTruthy();
    });

    expect(window.location.pathname).toBe('/applicant');
    expect(container.textContent).toContain('Applicant Portal');
    expect(container.textContent).toContain('No verification records found.');
    expect(container.textContent).not.toContain('Risk Calibration');
    expect(container.textContent).not.toContain('Audit Ledger');
    expect(container.textContent).not.toContain('91.4');
    expect(container.textContent).not.toContain('+12.5%');
    expect(fetchCasesSpy).not.toHaveBeenCalled();
    expect(fetchConfigSpy).not.toHaveBeenCalled();
  });

  it('Applicant dashboard displays TID, Token ID, statuses, and blocks PDF certificate until Verified', async () => {
    vi.spyOn(api, 'fetchMyVerifications').mockResolvedValue([UNDER_REVIEW_RECORD]);
    vi.spyOn(api, 'fetchMyEmails').mockResolvedValue({ emails: [], count: 0, smtp_configured: false });
    vi.spyOn(firebaseClient, 'subscribeToApplicantVerifications').mockImplementation(() => () => {});
    const onNotify = vi.fn();

    await act(async () => {
      root.render(
        <ThemeProvider>
          <ApplicantPortal
            userProfile={APPLICANT_PROFILE}
            activeUid="USR-APP-01"
            health={{ status: 'healthy', backend_healthy: true } as any}
            toasts={[]}
            onDismissToast={vi.fn()}
            onNotify={onNotify}
            onLogout={vi.fn()}
          />
        </ThemeProvider>
      );
    });

    await vi.waitFor(() => {
      expect(container.textContent).toContain('TID-2026-AABB1122');
    });

    expect(container.textContent).toContain('VTOK-1122-3344-5566');
    expect(container.textContent).toContain('APP-2026-0001');
    expect(container.textContent).toContain('Under Review');
    expect(container.textContent).toContain('Pending Officer Review');
    expect(container.textContent).toContain('Document Check Complete (Consistent)');
    expect(container.textContent).toContain('Liveness & Face Match Checked');

    // Certificate should not be downloadable yet
    const downloadBtns = Array.from(container.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('Download Certificate (PDF)')
    );
    expect(downloadBtns.length).toBe(0);
  });

  it('Applicant dashboard enables Official PDF Certificate download only when status is Verified', async () => {
    const verifiedRecord: ApplicantVerificationRecord = {
      ...UNDER_REVIEW_RECORD,
      status: 'Verified',
      reviewer_status: 'Approved by Authorized Officer',
      certificate_id: 'CERT-2026-99887766',
      certificate_eligible: true,
      certificate_issued_at: '2026-12-11T06:10:00Z',
      certificate_hash: 'sha256-real-cert-hash',
      verified_at: '2026-12-11T06:10:00Z'
    };

    vi.spyOn(api, 'fetchMyVerifications').mockResolvedValue([verifiedRecord]);
    vi.spyOn(api, 'fetchMyEmails').mockResolvedValue({ emails: [], count: 0, smtp_configured: false });
    vi.spyOn(firebaseClient, 'subscribeToApplicantVerifications').mockImplementation(() => () => {});
    const pdfSpy = vi
      .spyOn(api, 'downloadVerificationCertificatePdf')
      .mockResolvedValue(new Blob(['%PDF-1.4\n'], { type: 'application/pdf' }));

    await act(async () => {
      root.render(
        <ThemeProvider>
          <ApplicantPortal
            userProfile={APPLICANT_PROFILE}
            activeUid="USR-APP-01"
            health={{ status: 'healthy', backend_healthy: true } as any}
            toasts={[]}
            onDismissToast={vi.fn()}
            onNotify={vi.fn()}
            onLogout={vi.fn()}
          />
        </ThemeProvider>
      );
    });

    await vi.waitFor(() => {
      expect(container.textContent).toContain('Verified');
    });

    const certBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Download Certificate (PDF)')
    );
    const printBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Print Certificate')
    );
    expect(certBtn).toBeTruthy();
    expect(printBtn).toBeTruthy();

    await act(async () => {
      certBtn!.click();
    });

    expect(pdfSpy).toHaveBeenCalledWith('APP-2026-0001');

    // Switch to Official Emails tab and verify delivery pending indicator when SMTP is unconfigured
    const emailsTabBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Official Emails')
    );
    expect(emailsTabBtn).toBeTruthy();
    await act(async () => {
      emailsTabBtn!.click();
    });
    expect(container.querySelector('[data-testid="email-delivery-pending-banner"]')).toBeTruthy();
  });

  it('Officer session routes to Officer Workstation with OfficerVerificationsPanel and redirects /applicant to /officer', async () => {
    (window as any).happyDOM?.setURL('http://localhost:3000/applicant');
    localStorage.setItem('trustx_token', 'officer-jwt-token');
    localStorage.setItem(
      'trustx_user',
      JSON.stringify({
        id: 'USR-ACHEN-9921',
        email: 'officer.chen@trustx.ai',
        full_name: 'Dr. Aria Chen',
        role: 'Senior Trust Officer',
        badge_id: 'AUTH-9921',
        department: 'Forensic Intelligence Division',
        created_at: '2026-12-11T05:00:00Z',
        is_active: true
      })
    );

    vi.spyOn(api, 'fetchHealth').mockResolvedValue({ status: 'healthy', backend_healthy: true } as any);
    vi.spyOn(api, 'getCurrentUser').mockResolvedValue({
      id: 'USR-ACHEN-9921',
      email: 'officer.chen@trustx.ai',
      full_name: 'Dr. Aria Chen',
      role: 'Senior Trust Officer',
      badge_id: 'AUTH-9921',
      department: 'Forensic Intelligence Division',
      created_at: '2026-12-11T05:00:00Z',
      is_active: true
    } as any);
    vi.spyOn(api, 'fetchConfig').mockResolvedValue({ weights: {}, thresholds: {} } as any);
    vi.spyOn(api, 'fetchCases').mockResolvedValue([]);
    vi.spyOn(api, 'fetchDashboardSummary').mockResolvedValue({ total_cases: 0 } as any);
    vi.spyOn(api, 'fetchOfficerVerifications').mockResolvedValue([]);

    await act(async () => {
      root.render(<App />);
    });

    await vi.waitFor(() => {
      expect(container.textContent).toContain('Dr. Aria Chen');
    });

    expect(container.querySelector('[data-testid="applicant-portal-shell"]')).toBeNull();
    expect(window.location.pathname).toBe('/officer');
    expect(container.textContent).not.toContain('91.4');
    expect(container.textContent).not.toContain('+12.5%');
  });

  it('PublicVerifyView renders real verified token result cleanly', async () => {
    vi.spyOn(api, 'verifyPublicToken').mockResolvedValue({
      valid: true,
      status: 'Verified',
      tid: 'TID-2026-AABB1122',
      token_id: 'VTOK-1122-3344-5566',
      certificate_id: 'CERT-2026-99887766',
      verified_name: 'Ananya Verma',
      credential_type: 'Aadhaar Card',
      verification_date: '2026-12-11T06:10:00Z',
      integrity_hash: 'abc123integrity',
      issuer: 'TrustX AI – Digital Identity Verification Authority',
      scope: 'Document OCR, Biometric Liveness, and Authorized Officer Approval',
      disclaimer: 'Scope disclaimer text'
    });

    await act(async () => {
      root.render(
        <ThemeProvider>
          <PublicVerifyView initialToken="VTOK-1122-3344-5566" onBackToLogin={vi.fn()} />
        </ThemeProvider>
      );
    });

    await vi.waitFor(() => {
      expect(container.querySelector('[data-testid="public-verify-result"]')).toBeTruthy();
    });

    expect(container.textContent).toContain('Authentic Verified Digital Identity');
    expect(container.textContent).toContain('Ananya Verma');
    expect(container.textContent).toContain('CERT-2026-99887766');
  });

  it('Applicant session after page refresh never switches to Officer menu even if RTDB/Firestore emit a stale non-applicant role', async () => {
    (window as any).happyDOM?.setURL('http://localhost:3000/applicant');
    localStorage.setItem('trustx_token', 'applicant-jwt-token');
    localStorage.setItem('trustx_portal_role', 'applicant');
    localStorage.setItem(
      'trustx_auth_user',
      JSON.stringify({
        id: 'USR-APP-99',
        email: 'applicant.refresh@trustx-test.org',
        full_name: 'Rohan Kulkarni',
        role: 'Applicant',
        badge_id: 'APP-998877',
        department: 'Applicant Self-Service Portal',
        tid: 'TID-2026-REFRESH1',
        created_at: '2026-12-11T05:00:00Z',
        is_active: true
      })
    );

    vi.spyOn(firebaseClient, 'getActiveUid').mockReturnValue('USR-APP-99');
    vi.spyOn(firebaseClient, 'subscribeToRtdbUserProfile').mockImplementation((_uid, cb) => {
      cb({
        uid: 'USR-APP-99',
        email: 'applicant.refresh@trustx-test.org',
        full_name: 'Rohan Kulkarni',
        role: 'Senior Trust Officer',
        badge_id: 'TX-LEGACY',
        department: 'Digital Trust Forensic Unit'
      });
      return () => {};
    });
    vi.spyOn(firebaseClient, 'subscribeToUserProfile').mockImplementation((_uid, cb) => {
      cb({
        uid: 'USR-APP-99',
        email: 'applicant.refresh@trustx-test.org',
        full_name: 'Rohan Kulkarni',
        role: 'Senior Trust Officer',
        badge_id: 'TX-LEGACY',
        department: 'Digital Trust Forensic Unit'
      });
      return () => {};
    });
    const healRtdbSpy = vi.spyOn(firebaseClient, 'syncUserProfileToRtdb').mockResolvedValue({ success: true });

    vi.spyOn(api, 'fetchHealth').mockResolvedValue({
      status: 'healthy',
      backend_healthy: true,
      environment: 'test',
      timestamp: '2026-12-11T06:00:00Z'
    } as any);
    vi.spyOn(api, 'getCurrentUser').mockResolvedValue({
      id: 'USR-APP-99',
      email: 'applicant.refresh@trustx-test.org',
      full_name: 'Rohan Kulkarni',
      role: 'Applicant',
      badge_id: 'APP-998877',
      department: 'Applicant Self-Service Portal',
      tid: 'TID-2026-REFRESH1',
      created_at: '2026-12-11T05:00:00Z',
      is_active: true
    } as any);
    const fetchCasesSpy = vi.spyOn(api, 'fetchCases').mockResolvedValue([]);
    vi.spyOn(api, 'fetchMyVerifications').mockResolvedValue([]);
    vi.spyOn(api, 'fetchMyEmails').mockResolvedValue({ emails: [], count: 0, smtp_configured: false });
    vi.spyOn(firebaseClient, 'subscribeToApplicantVerifications').mockImplementation(() => () => {});

    await act(async () => {
      root.render(<App />);
    });

    await vi.waitFor(() => {
      expect(container.querySelector('[data-testid="applicant-portal-shell"]')).toBeTruthy();
    });

    // Allow RTDB & Firestore listeners to fire and settle
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(container.querySelector('[data-testid="applicant-portal-shell"]')).toBeTruthy();
    expect(window.location.pathname).toBe('/applicant');
    expect(container.textContent).toContain('Applicant Portal');
    expect(container.textContent).not.toContain('Verification Queue');
    expect(container.textContent).not.toContain('Audit Ledger');
    expect(container.textContent).not.toContain('AI Engine');
    expect(fetchCasesSpy).not.toHaveBeenCalled();
    expect(healRtdbSpy).toHaveBeenCalledWith(
      'USR-APP-99',
      expect.objectContaining({ role: 'Applicant' })
    );
  });

  it('isApplicantRole and isOfficerRole safely prevent empty or generic User roles from entering Officer menu', () => {
    expect(api.isApplicantRole('Applicant')).toBe(true);
    expect(api.isApplicantRole('User')).toBe(true);
    expect(api.isApplicantRole('')).toBe(true);
    expect(api.isApplicantRole(null)).toBe(true);
    expect(api.isOfficerRole('Applicant')).toBe(false);
    expect(api.isOfficerRole('User')).toBe(false);
    expect(api.isOfficerRole('')).toBe(false);
    expect(api.isOfficerRole('Senior Trust Officer')).toBe(true);
    expect(api.isOfficerRole('Forensics Specialist')).toBe(true);
  });
});
