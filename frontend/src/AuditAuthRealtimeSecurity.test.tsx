// @vitest-environment happy-dom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { MotionConfig } from 'framer-motion';

import App from './App';
import { AuthContainer } from './components/auth/AuthContainer';
import { LoginForm } from './components/auth/LoginForm';
import { SignUpForm } from './components/auth/SignUpForm';
import { ForgotPasswordForm } from './components/auth/ForgotPasswordForm';
import { LoginModal } from './components/views/LoginModal';
import { ReportsView } from './components/views/ReportsView';
import { ThemeProvider } from './context/ThemeContext';
import * as api from './api';
import * as firebaseClient from './firebase';

function setControlledInput(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('TrustX AI – Security Audit, Auth Flows, Real-Time DB & Responsive QA', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);

    // Prevent happy-dom WAAPI Animation.cancel() AbortError rejections on Framer Motion unmount
    if (typeof Element !== 'undefined') {
      Object.defineProperty(Element.prototype, 'animate', {
        writable: true,
        configurable: true,
        value: undefined
      });
    }

    if (!globalThis.ResizeObserver) {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as any;
    }

    vi.spyOn(firebaseClient, 'getAppCheckStatus').mockReturnValue({
      initialized: true,
      provider: 'ReCaptchaEnterpriseProvider',
      siteKeyMasked: '6LeTest...Masked',
      projectId: 'trustx-ai-platform',
      initError: null,
      lastTokenError: null
    } as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
  });

  it('1. Removes all demo credentials, prefilled values, and Fast Sign In shortcuts from Auth UI', async () => {
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <AuthContainer onAuthSuccess={vi.fn()} health={null} />
          </ThemeProvider>
        </MotionConfig>
      );
    });

    const emailInput = container.querySelector('#login-email') as HTMLInputElement;
    const passwordInput = container.querySelector('#login-password') as HTMLInputElement;
    expect(emailInput.value).toBe('');
    expect(passwordInput.value).toBe('');

    const html = container.innerHTML;
    expect(html).not.toContain('officer.chen@trustx.ai');
    expect(html).not.toContain('TrustX@2026!');
    expect(html).not.toContain('analyst.valkyrie@trustx.ai');
    expect(html).not.toContain('SecurePassword#2026');
    expect(html).not.toContain('Fast Sign In');
    expect(html).toContain('Log in');
    expect(html).toContain('Officer login');
    expect(html).not.toMatch(/phone\s*login/i);

    await act(async () => {
      root.unmount();
    });
  });

  it('2. LoginForm validates input, toggles password visibility, and surfaces real auth errors', async () => {
    const loginSpy = vi.spyOn(api, 'loginUser').mockRejectedValueOnce(new Error('Invalid email or password.'));
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <MotionConfig reducedMotion="always">
          <LoginForm
            onSuccess={vi.fn()}
            onNavigateToSignUp={vi.fn()}
            onNavigateToForgotPassword={vi.fn()}
          />
        </MotionConfig>
      );
    });

    const emailInput = container.querySelector('#login-email') as HTMLInputElement;
    const passwordInput = container.querySelector('#login-password') as HTMLInputElement;
    const toggleBtn = container.querySelector('button[aria-label="Show password"]') as HTMLButtonElement;
    const submitBtn = container.querySelector('button[type="submit"]') as HTMLButtonElement;

    // Toggle visibility
    expect(passwordInput.type).toBe('password');
    await act(async () => {
      toggleBtn.click();
    });
    expect(passwordInput.type).toBe('text');

    // Fill valid email format with wrong password -> loginUser called and error displayed
    await act(async () => {
      setControlledInput(emailInput, 'user@example.org');
      setControlledInput(passwordInput, 'WrongPass99');
    });

    await act(async () => {
      submitBtn.click();
    });

    await vi.waitFor(() => {
      expect(loginSpy).toHaveBeenCalledWith('user@example.org', 'WrongPass99', true);
      expect(container.textContent).toContain('Invalid email or password.');
    });

    await act(async () => {
      root.unmount();
    });
  });

  it('3. SignUpForm & ForgotPasswordForm enforce validation and have zero prefilled demo emails', async () => {
    const root = createRoot(container);
    const registerSpy = vi.spyOn(api, 'registerUser').mockResolvedValueOnce({
      access_token: 'tok-signup-1',
      token_type: 'bearer',
      user: {
        id: 'uid-new-1',
        email: 'inspector@agency.org',
        full_name: 'Inspector Morgan',
        role: 'Analyst',
        badge_id: 'TX-001',
        department: 'Trust Unit',
        created_at: new Date().toISOString(),
        is_active: true
      }
    });

    await act(async () => {
      root.render(
        <MotionConfig reducedMotion="always">
          <SignUpForm onSuccess={vi.fn()} onNavigateToLogin={vi.fn()} />
        </MotionConfig>
      );
    });

    const nameEl = container.querySelector('#signup-name') as HTMLInputElement;
    const emailEl = container.querySelector('#signup-email') as HTMLInputElement;
    const passEl = container.querySelector('#signup-password') as HTMLInputElement;
    const confirmEl = container.querySelector('#signup-confirm-password') as HTMLInputElement;
    const termsCheckbox = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    const submitBtn = container.querySelector('button[type="submit"]') as HTMLButtonElement;

    expect(emailEl.value).toBe('');

    await act(async () => {
      setControlledInput(nameEl, 'Inspector Morgan');
      setControlledInput(emailEl, 'inspector@agency.org');
      setControlledInput(passEl, 'StrongPass!2026');
      setControlledInput(confirmEl, 'Mismatch!2026');
      if (!termsCheckbox.checked) termsCheckbox.click();
    });

    await act(async () => {
      submitBtn.click();
    });
    expect(container.textContent).toMatch(/do not match/i);
    expect(registerSpy).not.toHaveBeenCalled();

    // Fix confirm password -> submits
    await act(async () => {
      setControlledInput(confirmEl, 'StrongPass!2026');
    });
    await act(async () => {
      submitBtn.click();
    });
    await vi.waitFor(() => {
      expect(registerSpy).toHaveBeenCalledTimes(1);
    });

    // Check ForgotPasswordForm & LoginModal empty defaults
    const resetSpy = vi.spyOn(api, 'requestPasswordReset').mockResolvedValue({
      message: 'If an account exists for that email address, reset instructions have been sent.',
      delivery_method: 'firebase_email'
    });

    await act(async () => {
      root.render(
        <MotionConfig reducedMotion="always">
          <ForgotPasswordForm
            onNavigateToLogin={vi.fn()}
            onNavigateToResetWithToken={vi.fn()}
          />
        </MotionConfig>
      );
    });
    const forgotEmail = container.querySelector('input[type="email"]') as HTMLInputElement;
    expect(forgotEmail.value).toBe('');
    await act(async () => {
      setControlledInput(forgotEmail, 'recover@agency.org');
    });
    await act(async () => {
      (container.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    });
    await vi.waitFor(() => {
      expect(resetSpy).toHaveBeenCalledWith('recover@agency.org');
    });

    await act(async () => {
      root.render(
        <MotionConfig reducedMotion="always">
          <LoginModal isOpen={true} onClose={vi.fn()} onLoginSuccess={vi.fn()} />
        </MotionConfig>
      );
    });
    const modalEmail = container.querySelector('input[type="email"]') as HTMLInputElement;
    const modalPass = container.querySelector('input[type="password"]') as HTMLInputElement;
    expect(modalEmail.value).toBe('');
    expect(modalPass.value).toBe('');

    await act(async () => {
      root.unmount();
    });
  });

  it('4. Protected routes block unauthenticated dashboard access and real-time listeners subscribe & clean up properly', async () => {
    const unsubProfile = vi.fn();
    const unsubCases = vi.fn();
    const unsubRtdb = vi.fn();
    const unsubAuth = vi.fn();

    let capturedCasesCallback: ((cases: any[]) => void) | null = null;

    vi.spyOn(firebaseClient, 'getActiveUid').mockReturnValue('uid-live-test');
    vi.spyOn(firebaseClient, 'subscribeToAuthState').mockImplementation(() => unsubAuth);
    vi.spyOn(firebaseClient, 'subscribeToRtdbConnection').mockImplementation((cb) => {
      cb(true);
      return unsubRtdb;
    });
    vi.spyOn(firebaseClient, 'subscribeToUserProfile').mockImplementation((_uid, cb) => {
      cb({
        id: 'uid-live-test',
        email: 'live.officer@example.org',
        full_name: 'Live Officer',
        role: 'Senior Trust Officer',
        badge_id: 'TX-LIVE',
        department: 'Forensic Operations'
      });
      return unsubProfile;
    });
    vi.spyOn(firebaseClient, 'subscribeToUserCases').mockImplementation((_uid, cb) => {
      capturedCasesCallback = cb;
      return unsubCases;
    });

    vi.spyOn(api, 'fetchHealth').mockResolvedValue({ status: 'ok', version: '2.0.0' } as any);
    vi.spyOn(api, 'fetchConfig').mockResolvedValue({} as any);
    vi.spyOn(api, 'fetchCases').mockResolvedValue([]);
    vi.spyOn(api, 'fetchDashboardSummary').mockResolvedValue({
      total_cases: 0,
      pending_cases: 0,
      verified_cases: 0,
      flagged_cases: 0,
      average_trust_score: 0,
      trend_series: []
    } as any);
    vi.spyOn(api, 'getCurrentUser').mockResolvedValue({
      id: 'uid-live-test',
      email: 'live.officer@example.org',
      full_name: 'Live Officer',
      role: 'Senior Trust Officer',
      badge_id: 'TX-LIVE',
      department: 'Forensic Operations',
      created_at: new Date().toISOString(),
      is_active: true
    });

    const unauthRoot = createRoot(container);

    // First verify unauthenticated render blocks protected workstation
    await act(async () => {
      unauthRoot.render(
        <MotionConfig reducedMotion="always">
          <App />
        </MotionConfig>
      );
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(container.querySelector('main#main-content')).toBeNull();

    // Now simulate authenticated mount with a fresh root
    await act(async () => {
      unauthRoot.unmount();
    });
    localStorage.setItem('trustx_token', 'valid-session-tok');
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <MotionConfig reducedMotion="always">
          <App />
        </MotionConfig>
      );
      await new Promise((r) => setTimeout(r, 60));
    });

    expect(container.querySelector('main#main-content')).not.toBeNull();
    expect(container.textContent).toContain('Live');
    expect(firebaseClient.subscribeToUserProfile).toHaveBeenCalledWith('uid-live-test', expect.any(Function));
    expect(firebaseClient.subscribeToUserCases).toHaveBeenCalledWith('uid-live-test', expect.any(Function));

    // Push live Firestore onSnapshot update -> UI updates automatically without page reload
    await act(async () => {
      capturedCasesCallback?.([
        {
          case_id: 'CASE-RT-901',
          applicant_name: 'Realtime Verified Applicant',
          credential_type: 'Passport',
          status: 'APPROVED',
          created_at: new Date().toISOString(),
          assessment: {
            digital_trust_score: 94.5,
            risk_tier: 'LOW_RISK_FAST_TRACK',
            document_forensics: {},
            biometric_liveness: {},
            contextual_behavior: {},
            metadata_integrity: {}
          }
        }
      ]);
    });

    expect(container.textContent).toContain('Realtime Verified Applicant');

    // Unmount cleans up all Firebase listeners cleanly
    await act(async () => {
      root.unmount();
    });
    expect(unsubProfile).toHaveBeenCalledTimes(1);
    expect(unsubCases).toHaveBeenCalledTimes(1);
    expect(unsubRtdb).toHaveBeenCalledTimes(1);
    expect(unsubAuth).toHaveBeenCalledTimes(1);
  });

  it('5. Dashboard fallback & ReportsView contain zero hardcoded fake statistics when cases are empty', async () => {
    const dash = await api.fetchDashboardSummary();
    expect(dash.total_cases).toBe(0);
    expect(dash.average_trust_score).toBe(0);
    expect(dash.trend_series).toEqual([]);

    const root = createRoot(container);
    await act(async () => {
      root.render(<ReportsView cases={[]} officerName="Real Officer" officerBadgeId="TX-900" />);
    });

    expect(container.textContent).not.toContain('Dr. Aria Chen');
    expect(container.textContent).not.toContain('REP-2026-Q4');
    expect(container.textContent).toContain('No Compliance Reports Generated Yet');

    await act(async () => {
      root.unmount();
    });
  });

  it('6. Firebase Security Rules files exist on disk with strict owner-isolation & default deny', () => {
    const proc = (globalThis as any).process;
    const fs = proc.getBuiltinModule('node:fs');
    const path = proc.getBuiltinModule('node:path');
    const projectRoot = path.resolve(proc.cwd(), '..');
    const firestoreRules = fs.readFileSync(path.join(projectRoot, 'firestore.rules'), 'utf8');
    const rtdbRules = fs.readFileSync(path.join(projectRoot, 'database.rules.json'), 'utf8');
    const storageRules = fs.readFileSync(path.join(projectRoot, 'storage.rules'), 'utf8');
    const firebaseJson = JSON.parse(fs.readFileSync(path.join(projectRoot, 'firebase.json'), 'utf8'));

    expect(firestoreRules).toContain('match /users/{userId}');
    expect(firestoreRules).toContain('isOwner(userId)');
    expect(firestoreRules).toContain('owner_uid');
    expect(firestoreRules).toContain('allow read, write: if false;');

    const rtdbParsed = JSON.parse(rtdbRules);
    expect(rtdbParsed.rules['.read']).toBe(false);
    expect(rtdbParsed.rules['.write']).toBe(false);
    expect(rtdbParsed.rules.users['$uid']['.read']).toContain('auth.uid === $uid');

    expect(storageRules).toContain('request.auth.uid == userId');
    expect(storageRules).toContain('allow read, write: if false;');

    expect(firebaseJson.firestore.rules).toBe('firestore.rules');
    expect(firebaseJson.database.rules).toBe('database.rules.json');
    expect(firebaseJson.storage.rules).toBe('storage.rules');
  });

  it('7. AuthContainer renders without crashes across all 11 desktop, tablet, and mobile viewports', async () => {
    const viewports = [
      [1920, 1080],
      [1600, 900],
      [1440, 900],
      [1366, 768],
      [1280, 720],
      [1024, 768],
      [360, 800],
      [375, 812],
      [390, 844],
      [412, 915],
      [430, 932]
    ];

    const root = createRoot(container);
    for (const [w, h] of viewports) {
      Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: w });
      Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: h });
      window.dispatchEvent(new Event('resize'));

      await act(async () => {
        root.render(
          <MotionConfig reducedMotion="always">
            <ThemeProvider>
              <AuthContainer onAuthSuccess={vi.fn()} health={null} />
            </ThemeProvider>
          </MotionConfig>
        );
      });

      expect(container.querySelector('.tx-auth-card')).not.toBeNull();
      expect(container.querySelector('#login-email')).not.toBeNull();
    }

    await act(async () => {
      root.unmount();
    });
  });

  it('8. Enforces UI alignment, CSS tokens, modal containment, and layout shell contracts', () => {
    const proc = (globalThis as any).process;
    const fs = proc.getBuiltinModule('node:fs');
    const path = proc.getBuiltinModule('node:path');
    const srcDir = path.resolve(proc.cwd(), 'src');
    const indexCss = fs.readFileSync(path.join(srcDir, 'index.css'), 'utf8');
    const toastTsx = fs.readFileSync(path.join(srcDir, 'components/ui/Toast.tsx'), 'utf8');
    const gaugeTsx = fs.readFileSync(path.join(srcDir, 'components/dashboard/TrustScoreGauge.tsx'), 'utf8');
    const settingsTsx = fs.readFileSync(path.join(srcDir, 'components/views/SettingsView.tsx'), 'utf8');
    const sidebarTsx = fs.readFileSync(path.join(srcDir, 'components/layout/DesktopSidebar.tsx'), 'utf8');
    const ocrWorkspaceTsx = fs.readFileSync(path.join(srcDir, 'components/documents/OcrResultsWorkspace.tsx'), 'utf8');
    const mediaUploadTsx = fs.readFileSync(path.join(srcDir, 'components/media/MediaUploadHub.tsx'), 'utf8');
    const indexHtml = fs.readFileSync(path.resolve(srcDir, '..', 'index.html'), 'utf8');

    // Defined highlight text token and safe pinch-zoom viewport
    expect(indexCss).toContain('--tx-highlight-text:');
    expect(indexHtml).not.toContain('user-scalable=no');

    // Toast mobile width & z-index stacking fix
    expect(toastTsx).toContain('w-auto sm:w-full');
    expect(toastTsx).toContain('z-[70]');

    // Gauge arc geometry & container stretch alignment
    expect(gaugeTsx).toContain('w-48 h-48 rotate-[135deg]');
    expect(gaugeTsx).toContain('h-full flex flex-col justify-between');

    // Settings grid breakpoint parity
    expect(settingsTsx).not.toContain('md:col-span-2');
    expect(settingsTsx).toContain('lg:col-span-2');

    // Sidebar collapsed icon centering & single collapse button
    expect(sidebarTsx).toContain('justify-center px-0 py-2.5');
    expect(sidebarTsx).not.toContain('Collapse Sidebar');

    // OCR two-column min-w-0 & safe zoom scrollport
    expect(ocrWorkspaceTsx).toContain('lg:col-span-5 min-w-0');
    expect(ocrWorkspaceTsx).toContain('lg:col-span-7 min-w-0');
    expect(ocrWorkspaceTsx).toContain('min-w-full min-h-full grid place-items-center');

    // MediaUploadHub PDF preview branch & DigiLocker / Modal valid backdrops
    expect(mediaUploadTsx).toContain("mediaType === 'document'");
    const filesToCheck = [
      'App.tsx',
      'components/ui/ExitConfirmModal.tsx',
      'components/views/LoginModal.tsx',
      'components/views/ReportsView.tsx',
      'components/verification/DigiLockerModal.tsx',
      'components/media/MediaReportView.tsx',
      'components/cases/CaseTable.tsx',
      'components/cases/CaseDetailModal.tsx',
      'components/layout/DesktopHeader.tsx',
      'components/layout/GlobalSearchBar.tsx'
    ];
    for (const rel of filesToCheck) {
      const content = fs.readFileSync(path.join(srcDir, rel), 'utf8');
      expect(content).not.toMatch(/bg-\[var\(--tx-bg\)\]\/\d+/);
      expect(content).not.toMatch(/border-\[var\(--tx-border\)\]\/\d+/);
      expect(content).not.toMatch(/divide-\[var\(--tx-border\)\]\/\d+/);
    }
  });
});
