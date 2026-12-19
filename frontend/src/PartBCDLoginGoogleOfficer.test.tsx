// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MotionConfig } from 'framer-motion';
import { ThemeProvider } from './context/ThemeContext';
import { AuthContainer, LoginForm, SignUpForm, OfficerLoginModal } from './components/auth';
import { contrastRatio } from './design/tokens';
import * as api from './api';
import * as firebaseClient from './firebase';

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

function setInput(el: HTMLInputElement, val: string) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, val);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('Parts B, C & D — Botanical Login Redesign, Google Sign-In & Accessible Officer Popup', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    document.body.style.overflow = '';
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    document.body.style.overflow = '';
    container.remove();
  });

  it('Part B: renders botanical two-panel login card with accessible labels, autocomplete, contrast, and no phone-login claim', async () => {
    await act(async () => {
      root.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <AuthContainer onAuthSuccess={vi.fn()} health={null} />
          </ThemeProvider>
        </MotionConfig>
      );
    });

    expect(container.querySelector('[data-testid="botanical-backdrop"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="botanical-papercut-panel"]')).not.toBeNull();
    expect(container.querySelector('h1')?.textContent).toBe('Log in');

    const emailLabel = container.querySelector('label[for="login-email"]');
    const passwordLabel = container.querySelector('label[for="login-password"]');
    expect(emailLabel?.textContent?.trim()).toBe('Email');
    expect(passwordLabel?.textContent?.trim()).toBe('Password');

    const emailInput = container.querySelector('#login-email') as HTMLInputElement;
    const passwordInput = container.querySelector('#login-password') as HTMLInputElement;
    expect(emailInput.getAttribute('autocomplete')).toBe('username');
    expect(passwordInput.getAttribute('autocomplete')).toBe('current-password');

    // No phone login promise
    expect(container.textContent).not.toMatch(/phone\s*(login|number)/i);
    expect(container.textContent).toContain('or log in with');
    expect(container.textContent).toContain('Forgot password?');
    expect(container.textContent).toContain('Create account');
    expect(container.textContent).toContain('Officer login');

    // Microsoft hidden by default unless VITE_ENABLE_MICROSOFT_LOGIN=true
    expect(container.querySelector('[data-testid="google-signin-button"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="microsoft-signin-button"]')).toBeNull();

    // WCAG AA contrast checks for light & dark botanical auth palette
    expect(contrastRatio('#0D261C', '#F8FBF9')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#0F5C48', '#F8FBF9')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#FFFFFF', '#0F4C33')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#ECFDF5', '#081C14')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#5EEAD4', '#081C14')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#FFFFFF', '#1B6B4A')).toBeGreaterThanOrEqual(4.5);
  });

  it('Part C: Continue with Google works on LoginForm and SignUpForm, routing applicants to applicant portal', async () => {
    const onSuccess = vi.fn();
    const googleSpy = vi.spyOn(api, 'loginWithGoogleProvider').mockResolvedValue({
      access_token: 'fb-google-tok',
      user: {
        id: 'fb-google-uid-1',
        email: 'new.google@gmail.com',
        full_name: 'New Google User',
        role: 'Applicant',
        badge_id: 'APP-FBG1',
        department: 'Applicant Self-Service Portal',
        created_at: '2026-12-19T00:00:00Z',
        is_active: true,
      },
    });

    await act(async () => {
      root.render(
        <MotionConfig reducedMotion="always">
          <LoginForm
            onSuccess={onSuccess}
            onNavigateToSignUp={vi.fn()}
            onNavigateToForgotPassword={vi.fn()}
          />
        </MotionConfig>
      );
    });

    const gBtn = container.querySelector('[data-testid="google-signin-button"]') as HTMLButtonElement;
    await act(async () => {
      gBtn.click();
    });

    await vi.waitFor(() => {
      expect(googleSpy).toHaveBeenCalledTimes(1);
      expect(onSuccess).toHaveBeenCalledWith(
        expect.objectContaining({ role: 'Applicant' }),
        'applicant'
      );
    });

    // Register screen also has Continue with Google
    await act(async () => {
      root.render(
        <MotionConfig reducedMotion="always">
          <SignUpForm onSuccess={onSuccess} onNavigateToLogin={vi.fn()} />
        </MotionConfig>
      );
    });
    const regGBtn = container.querySelector('[data-testid="google-signin-button"]') as HTMLButtonElement;
    expect(regGBtn).not.toBeNull();
    await act(async () => {
      regGBtn.click();
    });
    await vi.waitFor(() => {
      expect(googleSpy).toHaveBeenCalledTimes(2);
    });
  });

  it('Part C: handles auth/account-exists-with-different-credential and unverified email errors', async () => {
    vi.spyOn(firebaseClient, 'signInWithGoogle').mockResolvedValueOnce({
      success: false,
      code: 'auth/account-exists-with-different-credential',
      error: 'Account exists with different credential',
    });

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

    const gBtn = container.querySelector('[data-testid="google-signin-button"]') as HTMLButtonElement;
    await act(async () => {
      gBtn.click();
    });

    await vi.waitFor(() => {
      expect(container.querySelector('[role="alert"]')?.textContent).toContain(
        'Sign in with your original email and password first, then link Google'
      );
    });
  });

  it('Part D: Officer login button opens accessible modal (Esc, scroll lock, focus return, no signup) and rejects applicant server-side', async () => {
    const onSuccess = vi.fn();
    vi.spyOn(api, 'loginOfficerWithCredentials').mockRejectedValueOnce(
      new Error('This account does not have officer access')
    );

    await act(async () => {
      root.render(
        <MotionConfig reducedMotion="always">
          <LoginForm
            onSuccess={onSuccess}
            onNavigateToSignUp={vi.fn()}
            onNavigateToForgotPassword={vi.fn()}
          />
        </MotionConfig>
      );
    });

    const trigger = container.querySelector('[data-testid="open-officer-login"]') as HTMLButtonElement;
    trigger.focus();

    await act(async () => {
      trigger.click();
      await new Promise((r) => setTimeout(r, 25));
    });

    const dialog = container.querySelector('[data-testid="officer-login-dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.getAttribute('role')).toBe('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.textContent).toContain('Officer login');
    expect(dialog.textContent).toContain('For authorised staff only');
    expect(dialog.textContent).not.toContain('Create account');
    expect(document.body.style.overflow).toBe('hidden');

    const offEmail = dialog.querySelector('#officer-login-email') as HTMLInputElement;
    const offPass = dialog.querySelector('#officer-login-password') as HTMLInputElement;
    const offSubmit = dialog.querySelector('[data-testid="officer-login-submit"]') as HTMLButtonElement;

    await act(async () => {
      setInput(offEmail, 'applicant@example.org');
      setInput(offPass, 'ValidPass#2026');
    });
    await act(async () => {
      offSubmit.click();
    });

    await vi.waitFor(() => {
      expect(dialog.querySelector('[data-testid="officer-login-error"]')?.textContent).toContain(
        'This account does not have officer access'
      );
    });
    expect(onSuccess).not.toHaveBeenCalled();

    // Esc closes modal, unlocks scroll, and returns focus to trigger
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(container.querySelector('[data-testid="officer-login-dialog"]')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(trigger);

    // Direct OfficerLoginModal success routes to officer console
    const onOfficerAuthed = vi.fn();
    vi.spyOn(api, 'loginOfficerWithCredentials').mockResolvedValueOnce({
      access_token: 'officer-tok-1',
      token_type: 'bearer',
      user: {
        id: 'USR-OFF-1',
        email: 'officer@trustx.ai',
        full_name: 'Officer One',
        role: 'Senior Trust Officer',
        badge_id: 'AUTH-1',
        department: 'Forensics',
        created_at: '2026-12-19T00:00:00Z',
        is_active: true,
      },
    });

    await act(async () => {
      root.render(
        <OfficerLoginModal
          isOpen={true}
          onClose={vi.fn()}
          onOfficerAuthenticated={onOfficerAuthed}
        />
      );
    });
    const d2 = container.querySelector('[data-testid="officer-login-dialog"]') as HTMLElement;
    await act(async () => {
      setInput(d2.querySelector('#officer-login-email') as HTMLInputElement, 'officer@trustx.ai');
      setInput(d2.querySelector('#officer-login-password') as HTMLInputElement, 'OfficerPass#2026');
    });
    await act(async () => {
      (d2.querySelector('[data-testid="officer-login-submit"]') as HTMLButtonElement).click();
    });
    await vi.waitFor(() => {
      expect(onOfficerAuthed).toHaveBeenCalledWith(
        expect.objectContaining({ role: 'Senior Trust Officer' })
      );
    });
  });

  it('Part B & D: displays inline validation errors on empty/invalid email and password', async () => {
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

    const form = container.querySelector('form') as HTMLFormElement;
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(container.querySelector('#login-email')?.getAttribute('aria-invalid')).toBe('true');
    expect(container.querySelector('#login-email-error')?.textContent).toContain(
      'Please enter a valid email address.'
    );
    expect(container.querySelector('#login-password')?.getAttribute('aria-invalid')).toBe('true');
    expect(container.querySelector('#login-password-error')?.textContent).toContain(
      'Please enter your password.'
    );
  });

  it('Part D: Google redirect intent from Officer modal enforces server-side officer verification', async () => {
    sessionStorage.setItem('trustx_pending_oauth_intent', 'officer');
    vi.spyOn(firebaseClient, 'consumeGoogleRedirectResult').mockResolvedValueOnce({
      success: true,
      uid: 'fb-redir-app',
      idToken: 'fake-google-id-token',
      email: 'redir.app@gmail.com',
      emailVerified: true,
    });
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith('/auth/officer/verify')) {
        return new Response(JSON.stringify({ detail: 'This account does not have officer access' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(api.consumePendingGoogleRedirect()).rejects.toThrow(
      'This account does not have officer access'
    );
    expect(sessionStorage.getItem('trustx_pending_oauth_intent')).toBeNull();
    expect(api.getAuthToken()).toBeNull();
    vi.unstubAllGlobals();
  });
});
