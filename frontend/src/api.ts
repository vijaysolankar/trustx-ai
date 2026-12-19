import {
  HealthInfo,
  CaseRecord,
  AuditBlock,
  SyntheticPersona,
  ReviewAction,
  DashboardSummary,
  DigiLockerSimulateResponse,
  AuthUser,
  TokenResponse,
  ForgotPasswordResponse,
  ResetPasswordResponse,
  DocumentAnalysisReport,
  DocumentUnderstandingResult,
  OcrExtractionResult,
  CrossFieldVerifyResponse,
  IdentityVerificationResult,
  MediaAnalysisReport,
  MediaJobInfo,
  MediaReviewRequest,
  MediaReviewResponse,
  ApplicantVerificationRecord,
  OfficerVerificationRecord,
  PublicTokenVerificationResult,
  EmailOutboxItem,
  ApplicantVerificationStatus
} from './types';
import {
  firebaseAuth,
  waitForAuthInit,
  setAuthSessionPersistence,
  ensureUserProfileDocument,
  fetchUserProfileFromFirestore,
  syncCaseToFirestore,
  syncDocumentReportToFirestore,
  deleteDocumentFromFirestore,
  syncMediaReportToFirestore,
  deleteMediaReportFromFirestore,
  saveAnalysisHistoryToRtdb,
  deleteAnalysisHistoryFromRtdb,
  syncUserProfileToFirestore,
  syncUserProfileToRtdb,
  syncVerificationToFirestore,
  syncPublicVerificationToFirestore,
  lookupPublicVerificationInFirestore,
  logAuditToFirestore,
  uploadDocumentToFirebaseStorage,
  setProcessingStatusInRtdb,
  getAppCheckTokenSafe,
  signInFirebaseEmail,
  registerFirebaseEmail,
  sendFirebaseResetEmail,
  signOutFirebase,
  signInWithGoogle,
  signInWithMicrosoft,
  consumeGoogleRedirectResult,
  linkGoogleToCurrentUser
} from './firebase';
import {
  computeElaHeatmap,
  computeFileDigests,
  getCachedMediaReports,
  saveReportToLocalCache,
  deleteReportFromLocalCache,
  getReportFromLocalCache
} from './alternativeMediaModel';
import { saveHistorySnapshot } from './utils/historyCache';

// Track runtime demo mode status
let _isDemoMode = false;

export function isDemoModeActive(): boolean {
  return _isDemoMode;
}

export function setDemoMode(active: boolean) {
  _isDemoMode = active;
}

export function normalizeApiBase(url: string | null | undefined): string {
  if (!url || !url.trim()) return '/api';
  let clean = url.trim().replace(/\/+$/, '');
  // If user provided a URL without the /api path, append /api so endpoints match backend routing
  if (!clean.endsWith('/api')) {
    clean = `${clean}/api`;
  }
  return clean;
}

export function getCustomApiUrl(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('trustx_custom_api_url');
}

export function setCustomApiUrl(url: string | null) {
  if (typeof window === 'undefined') return;
  if (url && url.trim()) {
    const normalized = normalizeApiBase(url);
    localStorage.setItem('trustx_custom_api_url', normalized);
  } else {
    localStorage.removeItem('trustx_custom_api_url');
  }
}

export function getApiBase(): string {
  if (typeof window !== 'undefined') {
    const custom = localStorage.getItem('trustx_custom_api_url');
    if (custom) return normalizeApiBase(custom);
    if ((window as any).TRUSTX_API_URL) return normalizeApiBase((window as any).TRUSTX_API_URL);
  }
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) {
    return normalizeApiBase(import.meta.env.VITE_API_URL);
  }
  // When running inside Capacitor Android or Firebase Hosting without explicit VITE_API_URL
  if (typeof window !== 'undefined' && window.location) {
    const protocol = window.location.protocol || '';
    const origin = window.location.origin || '';
    const hostname = window.location.hostname || '';
    const port = window.location.port || '';
    if (protocol === 'capacitor:' || (origin.includes('localhost') && port === '')) {
      return 'http://10.0.2.2:8000/api';
    }
    if (hostname === 'trustx-ai.web.app' || hostname === 'trustx-ai.firebaseapp.com') {
      return 'https://trustx-ai-api.onrender.com/api';
    }
  }
  return '/api';
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('trustx_token') || sessionStorage.getItem('trustx_token');
}

export function setAuthToken(token: string | null, rememberMe: boolean = true) {
  if (typeof window === 'undefined') return;
  if (token) {
    if (rememberMe) {
      localStorage.setItem('trustx_token', token);
      sessionStorage.removeItem('trustx_token');
    } else {
      sessionStorage.setItem('trustx_token', token);
      localStorage.removeItem('trustx_token');
    }
  } else {
    localStorage.removeItem('trustx_token');
    sessionStorage.removeItem('trustx_token');
  }
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('trustx_refresh_token') || sessionStorage.getItem('trustx_refresh_token');
}

export function setRefreshToken(token: string | null, rememberMe: boolean = true) {
  if (typeof window === 'undefined') return;
  if (token) {
    if (rememberMe) {
      localStorage.setItem('trustx_refresh_token', token);
      sessionStorage.removeItem('trustx_refresh_token');
    } else {
      sessionStorage.setItem('trustx_refresh_token', token);
      localStorage.removeItem('trustx_refresh_token');
    }
  } else {
    localStorage.removeItem('trustx_refresh_token');
    sessionStorage.removeItem('trustx_refresh_token');
  }
}

export function getHistoryCacheScopeUid(): string {
  const activeFb = firebaseAuth?.currentUser?.uid;
  if (activeFb) return activeFb;
  const cachedUser = getStoredAuthUser();
  if (cachedUser?.id) return cachedUser.id;
  return 'default';
}

let _inflightRefreshPromise: Promise<string | null> | null = null;

export async function refreshSessionToken(): Promise<string | null> {
  if (_inflightRefreshPromise) {
    return _inflightRefreshPromise;
  }

  _inflightRefreshPromise = (async () => {
    try {
      const currentToken = getAuthToken();
      const remember = Boolean(typeof window !== 'undefined' && localStorage.getItem('trustx_token'));

      if (!isLocalJwtToken(currentToken) && firebaseAuth?.currentUser) {
        const freshIdToken = await firebaseAuth.currentUser.getIdToken(true).catch(() => null);
        if (freshIdToken) {
          setAuthToken(freshIdToken, remember);
          return freshIdToken;
        }
      }

      const refreshTok = getRefreshToken();
      if (!refreshTok) {
        return null;
      }

      const base = getApiBase();
      const headers = new Headers({ 'Content-Type': 'application/json' });
      const appCheckTok = await getAppCheckTokenSafe().catch(() => null);
      if (appCheckTok?.ok && appCheckTok.token) {
        headers.set('X-Firebase-AppCheck', appCheckTok.token);
      }

      const resp = await fetch(`${base}/auth/refresh`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ refresh_token: refreshTok })
      });
      if (!resp.ok) {
        return null;
      }
      const data = (await resp.json()) as TokenResponse;
      if (data?.access_token) {
        setAuthToken(data.access_token, remember);
        if (data.refresh_token) {
          setRefreshToken(data.refresh_token, remember);
        }
        if (data.user) {
          setStoredAuthUser(data.user);
        }
        return data.access_token;
      }
      return null;
    } catch {
      return null;
    } finally {
      _inflightRefreshPromise = null;
    }
  })();

  return _inflightRefreshPromise;
}

export function getAuthHeaders(): Record<string, string> {
  const token = getAuthToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// ==================== ROBUST NETWORK HELPER ====================

async function performFetchWithAuth(
  endpoint: string,
  options: RequestInit = {},
  allowSilentRefresh: boolean = true
): Promise<{ res: Response; cleanEndpoint: string }> {
  const base = getApiBase();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${base}${cleanEndpoint}`;

  const isMedia = cleanEndpoint.startsWith('/media');
  const controller = new AbortController();
  const isLongRunning =
    isMedia ||
    cleanEndpoint.startsWith('/analysis') ||
    cleanEndpoint.startsWith('/documents') ||
    cleanEndpoint === '/assess' ||
    cleanEndpoint.startsWith('/verify');
  const timeoutId = setTimeout(() => controller.abort(), isLongRunning ? 90000 : 30000);

  const mergedHeaders = new Headers(options.headers || {});
  const currentBearer = mergedHeaders.get('Authorization')?.replace(/^Bearer\s+/i, '').trim() || getAuthToken();
  if (mergedHeaders.has('Authorization') && firebaseAuth?.currentUser && !isLocalJwtToken(currentBearer)) {
    const freshIdToken = await firebaseAuth.currentUser.getIdToken().catch(() => null);
    if (freshIdToken) {
      const remember = Boolean(typeof window !== 'undefined' && localStorage.getItem('trustx_token'));
      setAuthToken(freshIdToken, remember);
      mergedHeaders.set('Authorization', `Bearer ${freshIdToken}`);
    }
  }
  if (!mergedHeaders.has('X-Firebase-AppCheck')) {
    const appCheckToken = await getAppCheckTokenSafe().catch(() => null);
    if (appCheckToken?.ok && appCheckToken.token) {
      mergedHeaders.set('X-Firebase-AppCheck', appCheckToken.token);
    }
  }

  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      headers: mergedHeaders,
      signal: controller.signal
    });
  } finally {
    clearTimeout(timeoutId);
  }

  const isAuthCredentialEndpoint =
    cleanEndpoint.startsWith('/auth/login') ||
    cleanEndpoint.startsWith('/auth/register') ||
    cleanEndpoint.startsWith('/auth/refresh');

  if (
    res.status === 401 &&
    allowSilentRefresh &&
    !isAuthCredentialEndpoint &&
    mergedHeaders.has('Authorization')
  ) {
    const refreshedToken = await refreshSessionToken();
    if (refreshedToken) {
      const retryHeaders = new Headers(mergedHeaders);
      retryHeaders.set('Authorization', `Bearer ${refreshedToken}`);
      res = await fetch(url, {
        ...options,
        headers: retryHeaders
      });
    }
  }

  return { res, cleanEndpoint };
}

async function requestJsonStrict<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  let res: Response;
  let cleanEndpoint: string;
  try {
    const fetched = await performFetchWithAuth(endpoint, options, true);
    res = fetched.res;
    cleanEndpoint = fetched.cleanEndpoint;
  } catch (netErr: any) {
    _isDemoMode = true;
    if (netErr?.name === 'AbortError') {
      throw new Error('Request timed out while loading data from TrustX AI backend.');
    }
    throw new Error(netErr?.message || 'Unable to reach TrustX AI backend.');
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    _isDemoMode = true;
    throw new Error(`Endpoint '${cleanEndpoint}' returned HTML instead of API JSON.`);
  }

  const text = await res.text();
  if (
    text.trim().startsWith('<') ||
    text.toLowerCase().includes('<!doctype') ||
    text.toLowerCase().includes('<html')
  ) {
    _isDemoMode = true;
    throw new Error(`Endpoint '${cleanEndpoint}' returned HTML instead of API JSON.`);
  }

  if (!res.ok) {
    let errDetail = `${res.status} ${res.statusText}`;
    try {
      const parsed = JSON.parse(text);
      if (parsed.detail) {
        errDetail = typeof parsed.detail === 'string' ? parsed.detail : JSON.stringify(parsed.detail);
      } else if (parsed.message) {
        errDetail = parsed.message;
      }
    } catch {}
    throw new Error(errDetail);
  }

  _isDemoMode = false;
  return JSON.parse(text) as T;
}

async function requestJson<T>(
  endpoint: string,
  options: RequestInit = {},
  fallback: () => Promise<T> | T
): Promise<T> {
  let res: Response;
  try {
    const fetched = await performFetchWithAuth(endpoint, options, true);
    res = fetched.res;
  } catch (netErr: any) {
    if (netErr.name === 'AbortError') {
      console.warn(`[TrustX AI] Request to '${endpoint}' timed out.`);
      _isDemoMode = true;
      return await fallback();
    }
    console.warn(`[TrustX AI] Network connection to '${endpoint}' unavailable: ${netErr.message}.`);
    _isDemoMode = true;
    return await fallback();
  }

  const contentType = res.headers.get('content-type') || '';

  // If server returned HTML (Firebase Hosting SPA rewrite returning index.html for missing backend)
  if (contentType.includes('text/html')) {
    console.warn(
      `[TrustX AI] Endpoint '${endpoint}' returned HTML (SPA fallback on this origin).`
    );
    _isDemoMode = true;
    return await fallback();
  }

  const text = await res.text();
  if (
    text.trim().startsWith('<') ||
    text.toLowerCase().includes('<!doctype') ||
    text.toLowerCase().includes('<html')
  ) {
    console.warn(
      `[TrustX AI] Endpoint '${endpoint}' returned HTML body.`
    );
    _isDemoMode = true;
    return await fallback();
  }

  if (!res.ok) {
    let errDetail = `${res.status} ${res.statusText}`;
    try {
      const parsed = JSON.parse(text);
      if (parsed.detail) {
        errDetail = typeof parsed.detail === 'string' ? parsed.detail : JSON.stringify(parsed.detail);
      } else if (parsed.message) {
        errDetail = parsed.message;
      }
    } catch {}
    throw new Error(errDetail);
  }

  // Successfully connected to real backend
  _isDemoMode = false;
  return JSON.parse(text) as T;
}

// ==================== USER-SCOPED CACHE HELPERS (NO FAKE PRODUCTION SEEDING) ====================

export const AUTH_USER_STORAGE_KEY = 'trustx_auth_user';
export const LEGACY_AUTH_USER_STORAGE_KEY = 'trustx_user';
export const PORTAL_ROLE_STORAGE_KEY = 'trustx_portal_role';
const USER_CASES_STORAGE_KEY = 'trustx_user_cases';
const USER_AUDIT_STORAGE_KEY = 'trustx_user_audit';
const USER_DOCS_STORAGE_KEY = 'trustx_user_docs';

export function isLocalJwtToken(token?: string | null): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[0].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const header = JSON.parse(atob(padded));
    return header?.alg === 'HS256';
  } catch {
    return false;
  }
}

export function getStoredAuthUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  const raw =
    localStorage.getItem(AUTH_USER_STORAGE_KEY) ||
    localStorage.getItem(LEGACY_AUTH_USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as AuthUser) : null;
  } catch {
    return null;
  }
}

export function setStoredAuthUser(user: AuthUser | null) {
  if (typeof window === 'undefined') return;
  if (!user) {
    localStorage.removeItem(AUTH_USER_STORAGE_KEY);
    localStorage.removeItem(LEGACY_AUTH_USER_STORAGE_KEY);
    return;
  }
  localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(user));
}

export function getStoredPortalRole(): 'applicant' | 'reviewer' | null {
  if (typeof window === 'undefined') return null;
  const raw =
    localStorage.getItem(PORTAL_ROLE_STORAGE_KEY) ||
    sessionStorage.getItem(PORTAL_ROLE_STORAGE_KEY);
  if (raw === 'applicant' || raw === 'reviewer') return raw;
  return null;
}

export function setStoredPortalRole(role: 'applicant' | 'reviewer' | null, rememberMe: boolean = true) {
  if (typeof window === 'undefined') return;
  if (!role) {
    localStorage.removeItem(PORTAL_ROLE_STORAGE_KEY);
    sessionStorage.removeItem(PORTAL_ROLE_STORAGE_KEY);
    return;
  }
  if (rememberMe) {
    localStorage.setItem(PORTAL_ROLE_STORAGE_KEY, role);
    sessionStorage.removeItem(PORTAL_ROLE_STORAGE_KEY);
  } else {
    sessionStorage.setItem(PORTAL_ROLE_STORAGE_KEY, role);
    localStorage.removeItem(PORTAL_ROLE_STORAGE_KEY);
  }
}

export function clearSessionCaches() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('trustx_refresh_token');
  sessionStorage.removeItem('trustx_refresh_token');
  localStorage.removeItem(AUTH_USER_STORAGE_KEY);
  localStorage.removeItem(LEGACY_AUTH_USER_STORAGE_KEY);
  localStorage.removeItem(PORTAL_ROLE_STORAGE_KEY);
  sessionStorage.removeItem(PORTAL_ROLE_STORAGE_KEY);
  localStorage.removeItem('trustx_demo_user');
  localStorage.removeItem(USER_CASES_STORAGE_KEY);
  localStorage.removeItem(USER_AUDIT_STORAGE_KEY);
  localStorage.removeItem(USER_DOCS_STORAGE_KEY);
}

export function getStoredCases(): CaseRecord[] {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem(USER_CASES_STORAGE_KEY);
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function saveStoredCases(cases: CaseRecord[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(USER_CASES_STORAGE_KEY, JSON.stringify(cases));
}

export function getStoredAuditChain(): AuditBlock[] {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem(USER_AUDIT_STORAGE_KEY);
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function saveStoredAuditChain(chain: AuditBlock[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(USER_AUDIT_STORAGE_KEY, JSON.stringify(chain));
}

function getStoredDocuments(): DocumentAnalysisReport[] {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem(USER_DOCS_STORAGE_KEY);
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function saveStoredDocument(doc: DocumentAnalysisReport) {
  if (typeof window === 'undefined') return;
  const current = getStoredDocuments();
  const updated = [doc, ...current.filter((d) => d.document_id !== doc.document_id)];
  localStorage.setItem(USER_DOCS_STORAGE_KEY, JSON.stringify(updated.slice(0, 30)));
}

function deleteStoredDocument(documentId: string): boolean {
  if (typeof window === 'undefined') return false;
  const current = getStoredDocuments();
  const updated = current.filter((d) => d.document_id !== documentId);
  localStorage.setItem(USER_DOCS_STORAGE_KEY, JSON.stringify(updated));
  return updated.length !== current.length;
}

// ==================== SYSTEM TELEMETRY & HEALTH ====================

export async function verifyBackendAppCheck(): Promise<{
  verified: boolean;
  backendOnline: boolean;
  app_id?: string;
  expires_at?: number;
  project_id?: string;
  error?: string;
}> {
  const tokenRes = await getAppCheckTokenSafe();
  if (!tokenRes.ok || !tokenRes.token) {
    return {
      verified: false,
      backendOnline: false,
      error: tokenRes.error || 'Unable to acquire a Firebase App Check token from client provider.'
    };
  }

  const base = getApiBase();
  const url = `${base}/security/app-check/verify`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Firebase-AppCheck': tokenRes.token
      },
      body: JSON.stringify({ token: tokenRes.token })
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('text/html')) {
      return {
        verified: false,
        backendOnline: false,
        error: `Custom backend unreachable at '${base}' (returned SPA HTML).`
      };
    }
    const data = await res.json();
    if (!res.ok || !data?.verified) {
      return {
        verified: false,
        backendOnline: true,
        error: data?.error || data?.detail || `Backend rejected App Check token (HTTP ${res.status}).`
      };
    }
    return {
      verified: true,
      backendOnline: true,
      app_id: data.app_id,
      expires_at: data.expires_at,
      project_id: data.project_id
    };
  } catch (err: any) {
    return {
      verified: false,
      backendOnline: false,
      error: err?.message || 'Failed to connect to custom backend App Check endpoint.'
    };
  }
}

export async function fetchHealth(): Promise<HealthInfo> {
  return requestJson<HealthInfo>('/health', { headers: getAuthHeaders() }, () => {
    const cases = getStoredCases();
    const chain = getStoredAuditChain();
    return {
      status: 'offline',
      backend_healthy: false,
      is_connected: false,
      app_name: 'TrustX AI',
      version: '1.0.0',
      environment: 'offline',
      audit_blocks_count: chain.length,
      total_cases_count: cases.length,
      ocr_available: true,
      ai_engines: {
        document_forensics: { status: 'offline', available: false },
        ocr_engine: {
          status: 'online',
          name: 'Browser Tesseract.js & PDF.js OCR',
          available: true,
          details: 'Client-side OCR & multi-page PDF processing active'
        },
        biometrics_engine: { status: 'offline', available: false },
        context_engine: { status: 'offline', available: false },
        sovereign_digilocker: { status: 'not_configured', available: false }
      },
      timestamp: new Date().toISOString()
    };
  });
}

// ==================== AUTHENTICATION API (FIREBASE AUTH + BACKEND JWT) ====================

function formatFirebaseAuthError(code?: string, fallbackMsg?: string): string {
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/user-not-found' ||
    code === 'auth/wrong-password'
  ) {
    return 'Invalid email address or password. Please verify your credentials and try again.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/user-disabled') {
    return 'Unable to sign in with this account. Contact your administrator.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many failed sign-in attempts. Please wait a few minutes and try again.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Unable to complete registration with the provided details.';
  }
  if (code === 'auth/weak-password') {
    return 'Password is too weak. Use at least 8 characters with uppercase, numbers, and symbols.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'An account already exists with a different sign-in method. Sign in with your original email and password first, then link Google from your profile.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Sign-in window was closed before completing authentication.';
  }
  if (code === 'auth/unverified-email') {
    return 'A verified email address is required for Google Sign-In.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while reaching Firebase Authentication. Check your connection and retry.';
  }
  return fallbackMsg || 'Unable to sign in. Please verify your credentials and try again.';
}

const OFFICER_ROLE_KEYWORDS = [
  'officer',
  'specialist',
  'investigator',
  'analyst',
  'compliance',
  'admin',
  'administrator',
  'director',
  'auditor',
  'senior'
];

export function isOfficerRole(role?: string | null): boolean {
  const r = (role || '').trim().toLowerCase();
  if (!r || r === 'applicant' || r === 'user') return false;
  return OFFICER_ROLE_KEYWORDS.some((kw) => r.includes(kw));
}

export function isApplicantRole(role?: string | null): boolean {
  const r = (role || '').trim().toLowerCase();
  if (!r || r === 'applicant' || r === 'user') return true;
  return !isOfficerRole(r);
}

function buildAuthUserFromFirebase(
  uid: string,
  email: string,
  displayName?: string | null,
  fallbackProfile?: Partial<AuthUser>
): AuthUser {
  const cleanName =
    displayName ||
    fallbackProfile?.full_name ||
    email
      .split('@')[0]
      .replace(/[-_.]+/g, ' ')
      .replace(/\b\w/g, (l) => l.toUpperCase()) ||
    'TrustX User';
  const resolvedRole = fallbackProfile?.role || 'Applicant';
  const isApp = isApplicantRole(resolvedRole);

  return {
    id: uid,
    email,
    full_name: cleanName,
    role: resolvedRole,
    badge_id: fallbackProfile?.badge_id || (isApp ? `APP-${uid.slice(0, 6).toUpperCase()}` : `TX-${uid.slice(0, 6).toUpperCase()}`),
    department: fallbackProfile?.department || (isApp ? 'Applicant Self-Service Portal' : 'Digital Trust Forensic Unit'),
    created_at: fallbackProfile?.created_at || new Date().toISOString(),
    is_active: true,
    last_login: new Date().toISOString(),
    tid: fallbackProfile?.tid || null
  };
}

async function syncFirebaseSessionWithBackend(idToken: string, fullName?: string, role?: string): Promise<AuthUser | null> {
  try {
    const base = getApiBase();
    const res = await fetch(`${base}/auth/sync-firebase`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`
      },
      body: JSON.stringify({ full_name: fullName, role })
    });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return null;
    return (await res.json()) as AuthUser;
  } catch {
    return null;
  }
}

export async function loginUser(
  email: string,
  password: string,
  rememberMe: boolean = true,
  portalRole?: 'applicant' | 'reviewer'
): Promise<TokenResponse> {
  const cleanEmail = email.trim();
  if (!cleanEmail || !password) {
    throw new Error('Email address and password are required.');
  }

  await setAuthSessionPersistence(rememberMe).catch(() => {});

  const defaultRequestedRole = portalRole === 'reviewer' ? 'Senior Trust Officer' : 'Applicant';

  const loginViaFirebase = async (): Promise<TokenResponse> => {
    const fbRes = await signInFirebaseEmail(cleanEmail, password, rememberMe);
    if (!fbRes.success || !fbRes.idToken || !fbRes.uid) {
      throw new Error(formatFirebaseAuthError(fbRes.code, fbRes.error));
    }

    const fsLookup = await fetchUserProfileFromFirestore(fbRes.uid).catch(() => ({
      profile: null,
      missing: true
    }));
    const fsRole = fsLookup.profile?.role;
    if (portalRole === 'applicant' && fsRole && isOfficerRole(fsRole)) {
      await signOutFirebase().catch(() => {});
      throw new Error(
        'Access denied: Officer/Reviewer accounts must sign in using the Reviewer portal role.'
      );
    }

    const backendSynced = await syncFirebaseSessionWithBackend(
      fbRes.idToken,
      fsLookup.profile?.full_name || fbRes.displayName || undefined,
      'Applicant'
    );

    const resolvedRole = backendSynced?.role || fsRole || 'Applicant';
    if (portalRole === 'reviewer' && isApplicantRole(resolvedRole)) {
      await signOutFirebase().catch(() => {});
      throw new Error(
        'Access denied: This account is registered as an Applicant and cannot access the Officer/Reviewer Workstation. Select Applicant to sign in.'
      );
    }
    if (portalRole === 'applicant' && !isApplicantRole(resolvedRole)) {
      await signOutFirebase().catch(() => {});
      throw new Error(
        'Access denied: Officer/Reviewer accounts must sign in using the Reviewer portal role.'
      );
    }

    const matchedUser = backendSynced || buildAuthUserFromFirebase(
      fbRes.uid,
      fbRes.email || cleanEmail,
      fsLookup.profile?.full_name || fbRes.displayName,
      {
        role: resolvedRole,
        badge_id: fsLookup.profile?.badge_id,
        department: fsLookup.profile?.department,
        tid: fsLookup.profile?.tid || null
      }
    );

    setAuthToken(fbRes.idToken, rememberMe);
    setStoredAuthUser(matchedUser);
    setStoredPortalRole(portalRole || (isApplicantRole(matchedUser.role) ? 'applicant' : 'reviewer'), rememberMe);

    return {
      access_token: fbRes.idToken,
      token_type: 'bearer',
      user: matchedUser
    };
  };

  let res: TokenResponse;
  let usedBackendJwtFallback = false;
  try {
    // Firebase Auth is the primary cross-device identity source
    res = await loginViaFirebase();
  } catch (fbErr: any) {
    if (String(fbErr?.message || '').startsWith('Access denied:')) {
      throw fbErr;
    }
    // Allow fallback to backend JWT only when a remote/local backend is reachable and Firebase rejected/was unavailable
    try {
      res = await requestJson<TokenResponse>(
        '/auth/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password, remember_me: rememberMe })
        },
        () => {
          throw fbErr;
        }
      );
      if (portalRole === 'reviewer' && isApplicantRole(res?.user?.role)) {
        throw new Error(
          'Access denied: This account is registered as an Applicant and cannot access the Officer/Reviewer Workstation.'
        );
      }
      if (portalRole === 'applicant' && res?.user?.role && !isApplicantRole(res.user.role)) {
        throw new Error(
          'Access denied: Officer/Reviewer accounts must sign in using the Reviewer portal role.'
        );
      }
      usedBackendJwtFallback = true;
    } catch (innerErr: any) {
      if (String(innerErr?.message || '').startsWith('Access denied:')) {
        throw innerErr;
      }
      throw fbErr;
    }
  }

  if (usedBackendJwtFallback) {
    // Clear any stale Firebase Auth session in IndexedDB so refresh does not hijack the backend JWT session
    await signOutFirebase().catch(() => {});
  }
  if (res?.access_token) {
    setAuthToken(res.access_token, rememberMe);
  }
  if (res?.refresh_token) {
    setRefreshToken(res.refresh_token, rememberMe);
  }
  if (res?.user) {
    setStoredAuthUser(res.user);
    setStoredPortalRole(portalRole || (isApplicantRole(res.user.role) ? 'applicant' : 'reviewer'), rememberMe);
    if (!usedBackendJwtFallback) {
      await Promise.race([
        Promise.allSettled([
          syncUserProfileToFirestore(res.user).catch((e) => console.warn('[Firestore] Sync warning:', e)),
          syncUserProfileToRtdb(res.user.id, res.user).catch(() => {})
        ]),
        new Promise<void>((resolve) => setTimeout(resolve, 1500))
      ]);
    }
  }

  return res;
}

export async function completeOAuthSessionFromFirebaseResult(
  oauthRes: {
    success: boolean;
    redirected?: boolean;
    uid?: string;
    idToken?: string;
    email?: string | null;
    displayName?: string | null;
    emailVerified?: boolean;
    code?: string;
    error?: string;
  },
  rememberMe: boolean = true
): Promise<{ redirected?: boolean; user?: AuthUser; access_token?: string }> {
  if (oauthRes.redirected) {
    return { redirected: true };
  }
  if (!oauthRes.success || !oauthRes.idToken || !oauthRes.uid) {
    throw new Error(formatFirebaseAuthError(oauthRes.code, oauthRes.error));
  }
  if (oauthRes.emailVerified === false) {
    await signOutFirebase().catch(() => {});
    throw new Error('A verified email address is required for Google Sign-In.');
  }

  // Always request Applicant role on Google/social sign-in; server preserves existing officer roles only if already assigned
  const backendUser = await syncFirebaseSessionWithBackend(
    oauthRes.idToken,
    oauthRes.displayName || undefined,
    'Applicant'
  );
  if (!backendUser) {
    // Fallback when backend is unreachable: check Firestore profile, default strictly to Applicant
    const fsLookup = await fetchUserProfileFromFirestore(oauthRes.uid).catch(() => ({
      profile: null,
      missing: true
    }));
    const resolvedRole = fsLookup.profile?.role || 'Applicant';
    const localUser = buildAuthUserFromFirebase(
      oauthRes.uid,
      oauthRes.email || fsLookup.profile?.email || '',
      fsLookup.profile?.full_name || oauthRes.displayName,
      {
        role: resolvedRole,
        badge_id: fsLookup.profile?.badge_id,
        department: fsLookup.profile?.department,
        tid: fsLookup.profile?.tid || null
      }
    );
    setAuthToken(oauthRes.idToken, rememberMe);
    setStoredAuthUser(localUser);
    setStoredPortalRole(isApplicantRole(localUser.role) ? 'applicant' : 'reviewer', rememberMe);
    await Promise.race([
      Promise.allSettled([
        syncUserProfileToFirestore(localUser).catch(() => {}),
        syncUserProfileToRtdb(localUser.id, localUser).catch(() => {})
      ]),
      new Promise<void>((resolve) => setTimeout(resolve, 1200))
    ]);
    return { access_token: oauthRes.idToken, user: localUser };
  }

  setAuthToken(oauthRes.idToken, rememberMe);
  setStoredAuthUser(backendUser);
  setStoredPortalRole(isApplicantRole(backendUser.role) ? 'applicant' : 'reviewer', rememberMe);
  await Promise.race([
    Promise.allSettled([
      syncUserProfileToFirestore(backendUser).catch(() => {}),
      syncUserProfileToRtdb(backendUser.id, backendUser).catch(() => {})
    ]),
    new Promise<void>((resolve) => setTimeout(resolve, 1200))
  ]);
  return { access_token: oauthRes.idToken, user: backendUser };
}

export async function loginWithGoogleProvider(rememberMe: boolean = true) {
  const oauthRes = await signInWithGoogle(rememberMe);
  return completeOAuthSessionFromFirebaseResult(oauthRes, rememberMe);
}

export async function loginWithMicrosoftProvider(rememberMe: boolean = true) {
  const oauthRes = await signInWithMicrosoft(rememberMe);
  return completeOAuthSessionFromFirebaseResult(oauthRes, rememberMe);
}

const OAUTH_INTENT_KEY = 'trustx_pending_oauth_intent';

export async function consumePendingGoogleRedirect(): Promise<AuthUser | null> {
  const res = await consumeGoogleRedirectResult();
  let intent: string | null = null;
  if (typeof window !== 'undefined') {
    intent = sessionStorage.getItem(OAUTH_INTENT_KEY);
    sessionStorage.removeItem(OAUTH_INTENT_KEY);
  }
  if (!res) return null;
  if (intent === 'officer') {
    if (!res.success || !res.idToken) {
      throw new Error(formatFirebaseAuthError(res.code, res.error));
    }
    try {
      const officerUser = await _verifyOfficerSessionOnServer(res.idToken);
      if (isApplicantRole(officerUser.role) || !isOfficerRole(officerUser.role)) {
        await signOutFirebase().catch(() => {});
        setAuthToken(null);
        clearSessionCaches();
        throw new Error('This account does not have officer access');
      }
      setAuthToken(res.idToken, true);
      setStoredAuthUser(officerUser);
      setStoredPortalRole('reviewer', true);
      return officerUser;
    } catch (err) {
      await signOutFirebase().catch(() => {});
      setAuthToken(null);
      clearSessionCaches();
      throw err;
    }
  }
  const completed = await completeOAuthSessionFromFirebaseResult(res, true);
  return completed.user || null;
}

export async function linkGoogleProviderAccount() {
  return linkGoogleToCurrentUser();
}

async function _verifyOfficerSessionOnServer(bearerToken: string): Promise<AuthUser> {
  const base = getApiBase();
  const headers = new Headers({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${bearerToken}`
  });
  const appCheckTok = await getAppCheckTokenSafe().catch(() => null);
  if (appCheckTok?.ok && appCheckTok.token) {
    headers.set('X-Firebase-AppCheck', appCheckTok.token);
  }
  const resp = await fetch(`${base}/auth/officer/verify`, {
    method: 'POST',
    headers
  });
  const text = await resp.text();
  let parsed: any = null;
  try {
    parsed = JSON.parse(text);
  } catch {}
  if (!resp.ok) {
    const detail = parsed?.detail || `Officer verification failed (${resp.status}).`;
    throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
  }
  return parsed as AuthUser;
}

export async function loginOfficerWithCredentials(
  email: string,
  password: string,
  rememberMe: boolean = true
): Promise<TokenResponse> {
  const cleanEmail = email.trim();
  if (!cleanEmail || !password) {
    throw new Error('Email and password are required.');
  }

  // Try Firebase Auth first, then verify officer authorization strictly on the server
  let firebaseErr: Error | null = null;
  try {
    const fbRes = await signInFirebaseEmail(cleanEmail, password, rememberMe);
    if (fbRes.success && fbRes.idToken) {
      try {
        const officerUser = await _verifyOfficerSessionOnServer(fbRes.idToken);
        if (isApplicantRole(officerUser.role) || !isOfficerRole(officerUser.role)) {
          await signOutFirebase().catch(() => {});
          setAuthToken(null);
          clearSessionCaches();
          throw new Error('This account does not have officer access');
        }
        setAuthToken(fbRes.idToken, rememberMe);
        setStoredAuthUser(officerUser);
        setStoredPortalRole('reviewer', rememberMe);
        return {
          access_token: fbRes.idToken,
          token_type: 'bearer',
          user: officerUser
        };
      } catch (verifyErr: any) {
        await signOutFirebase().catch(() => {});
        setAuthToken(null);
        clearSessionCaches();
        throw verifyErr;
      }
    }
    firebaseErr = new Error(formatFirebaseAuthError(fbRes.code, fbRes.error));
  } catch (err: any) {
    if (String(err?.message || '').includes('does not have officer access')) {
      throw err;
    }
    firebaseErr = err;
  }

  // Backend local officer login fallback (rate-limited + server-enforced role check)
  try {
    const res = await requestJson<TokenResponse>(
      '/auth/officer/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password, remember_me: rememberMe })
      },
      () => {
        throw firebaseErr || new Error('Invalid email or password. Please verify your credentials.');
      }
    );
    if (isApplicantRole(res?.user?.role) || !isOfficerRole(res?.user?.role)) {
      await signOutFirebase().catch(() => {});
      setAuthToken(null);
      clearSessionCaches();
      throw new Error('This account does not have officer access');
    }
    await signOutFirebase().catch(() => {});
    setAuthToken(res.access_token, rememberMe);
    if (res.refresh_token) {
      setRefreshToken(res.refresh_token, rememberMe);
    }
    setStoredAuthUser(res.user);
    setStoredPortalRole('reviewer', rememberMe);
    return res;
  } catch (err: any) {
    await signOutFirebase().catch(() => {});
    setAuthToken(null);
    throw err;
  }
}

export async function loginOfficerWithGoogle(
  rememberMe: boolean = true
): Promise<{ redirected?: boolean; user?: AuthUser }> {
  if (typeof window !== 'undefined') {
    sessionStorage.setItem(OAUTH_INTENT_KEY, 'officer');
  }
  const oauthRes = await signInWithGoogle(rememberMe);
  if (oauthRes.redirected) {
    return { redirected: true };
  }
  if (typeof window !== 'undefined') {
    sessionStorage.removeItem(OAUTH_INTENT_KEY);
  }
  if (!oauthRes.success || !oauthRes.idToken) {
    throw new Error(formatFirebaseAuthError(oauthRes.code, oauthRes.error));
  }
  try {
    const officerUser = await _verifyOfficerSessionOnServer(oauthRes.idToken);
    if (isApplicantRole(officerUser.role) || !isOfficerRole(officerUser.role)) {
      await signOutFirebase().catch(() => {});
      setAuthToken(null);
      clearSessionCaches();
      throw new Error('This account does not have officer access');
    }
    setAuthToken(oauthRes.idToken, rememberMe);
    setStoredAuthUser(officerUser);
    setStoredPortalRole('reviewer', rememberMe);
    return { user: officerUser };
  } catch (err: any) {
    await signOutFirebase().catch(() => {});
    setAuthToken(null);
    clearSessionCaches();
    throw err;
  }
}

export async function registerUser(payload: {
  email: string;
  password: string;
  full_name: string;
  terms_accepted: boolean;
  role?: string;
}): Promise<TokenResponse> {
  const cleanEmail = payload.email.trim();
  const cleanName = payload.full_name.trim();
  if (!cleanName || !cleanEmail || !payload.password) {
    throw new Error('Full name, email, and password are required.');
  }
  if (!payload.terms_accepted) {
    throw new Error('You must accept the terms of service and security policy.');
  }

  const targetRole = payload.role || 'Applicant';
  const isApp = isApplicantRole(targetRole);

  await setAuthSessionPersistence(true).catch(() => {});

  const registerViaFirebase = async (): Promise<TokenResponse> => {
    const fbRes = await registerFirebaseEmail(cleanEmail, payload.password, cleanName, true);
    if (!fbRes.success || !fbRes.idToken || !fbRes.uid) {
      throw new Error(formatFirebaseAuthError(fbRes.code, fbRes.error));
    }

    const backendSynced = await syncFirebaseSessionWithBackend(fbRes.idToken, cleanName, targetRole);

    const newUser: AuthUser = backendSynced || {
      id: fbRes.uid,
      email: fbRes.email || cleanEmail,
      full_name: cleanName,
      role: targetRole,
      badge_id: isApp ? `APP-${fbRes.uid.slice(0, 6).toUpperCase()}` : `TX-${fbRes.uid.slice(0, 6).toUpperCase()}`,
      department: isApp ? 'Applicant Self-Service Portal' : 'Digital Trust Forensic Unit',
      created_at: new Date().toISOString(),
      is_active: true,
      last_login: new Date().toISOString(),
      tid: null
    };

    setAuthToken(fbRes.idToken, true);
    if (typeof window !== 'undefined') {
      localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(newUser));
    }

    return {
      access_token: fbRes.idToken,
      token_type: 'bearer',
      user: newUser
    };
  };

  let res: TokenResponse;
  let usedBackendJwtFallback = false;
  try {
    // Primary cross-device registration via Firebase Auth
    res = await registerViaFirebase();
  } catch (fbErr: any) {
    try {
      res = await requestJson<TokenResponse>(
        '/auth/register',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, role: targetRole })
        },
        () => {
          throw fbErr;
        }
      );
      usedBackendJwtFallback = true;
    } catch {
      throw fbErr;
    }
  }

  if (usedBackendJwtFallback) {
    await signOutFirebase().catch(() => {});
  }
  if (res?.access_token) {
    setAuthToken(res.access_token, true);
  }
  if (res?.refresh_token) {
    setRefreshToken(res.refresh_token, true);
  }
  if (res?.user) {
    setStoredAuthUser(res.user);
    setStoredPortalRole(isApplicantRole(res.user.role) ? 'applicant' : 'reviewer', true);
    if (!usedBackendJwtFallback) {
      await Promise.race([
        Promise.allSettled([
          syncUserProfileToFirestore(res.user).catch((e) => console.warn('[Firestore] Sync warning:', e)),
          syncUserProfileToRtdb(res.user.id, res.user).catch(() => {})
        ]),
        new Promise<void>((resolve) => setTimeout(resolve, 1500))
      ]);
    }
  }

  return res;
}

export async function getCurrentUser(): Promise<AuthUser> {
  await waitForAuthInit(3500).catch(() => null);

  const token = getAuthToken();
  const tokenIsLocalJwt = isLocalJwtToken(token);
  const fbCurrent = tokenIsLocalJwt ? null : firebaseAuth?.currentUser || null;
  if (!token && !fbCurrent) {
    throw new Error('No active authenticated session found.');
  }

  const storedPortalRole = getStoredPortalRole();

  const applyApplicantSessionGuard = (user: AuthUser): AuthUser => {
    const cached = getStoredAuthUser();
    const sameCachedApplicant =
      cached &&
      isApplicantRole(cached.role) &&
      (cached.id === user.id ||
        (cached.email && user.email && cached.email.toLowerCase() === user.email.toLowerCase()));
    if (storedPortalRole === 'applicant' && (sameCachedApplicant || !cached)) {
      if (!isApplicantRole(user.role)) {
        return {
          ...user,
          role: 'Applicant',
          department: cached?.department || 'Applicant Self-Service Portal'
        };
      }
    }
    return user;
  };

  const resolveFromFirebaseOrCache = async (): Promise<AuthUser> => {
    const fbUser = tokenIsLocalJwt ? null : firebaseAuth?.currentUser;
    if (fbUser) {
      const freshToken = await fbUser.getIdToken().catch(() => null);
      if (freshToken) {
        setAuthToken(freshToken, Boolean(typeof window !== 'undefined' && localStorage.getItem('trustx_token')));
      }
      const cachedProfile: Partial<AuthUser> = getStoredAuthUser() || {};
      const preferredRole =
        storedPortalRole === 'applicant' ? 'Applicant' : cachedProfile.role;

      const { profile: firestoreProfile } = await ensureUserProfileDocument(fbUser, {
        full_name: cachedProfile.full_name,
        role: preferredRole,
        badge_id: cachedProfile.badge_id,
        department: cachedProfile.department
      }).catch(() => ({ profile: null }));

      const merged = applyApplicantSessionGuard(
        buildAuthUserFromFirebase(
          fbUser.uid,
          fbUser.email || firestoreProfile?.email || cachedProfile.email || '',
          firestoreProfile?.full_name || fbUser.displayName,
          {
            ...cachedProfile,
            role: firestoreProfile?.role || preferredRole,
            badge_id: firestoreProfile?.badge_id || cachedProfile.badge_id,
            department: firestoreProfile?.department || cachedProfile.department
          }
        )
      );
      setStoredAuthUser(merged);
      return merged;
    }

    if (typeof window !== 'undefined' && token) {
      const stored = getStoredAuthUser();
      if (stored) {
        return applyApplicantSessionGuard(stored);
      }
    }
    throw new Error('Session expired or invalid. Please sign in again.');
  };

  try {
    const me = await requestJson<AuthUser>('/auth/me', { headers: getAuthHeaders() }, resolveFromFirebaseOrCache);
    const guarded = applyApplicantSessionGuard(me);
    setStoredAuthUser(guarded);
    return guarded;
  } catch (err) {
    if (!tokenIsLocalJwt && firebaseAuth?.currentUser) {
      return await resolveFromFirebaseOrCache();
    }
    setAuthToken(null);
    throw err;
  }
}

export async function logoutUser(): Promise<void> {
  try {
    await requestJson<void>(
      '/auth/logout',
      {
        method: 'POST',
        headers: getAuthHeaders()
      },
      () => {}
    );
  } finally {
    await signOutFirebase().catch(() => {});
    setAuthToken(null);
    clearSessionCaches();
  }
}

export async function requestPasswordReset(email: string): Promise<ForgotPasswordResponse> {
  const cleanEmail = email.trim();
  if (!cleanEmail) {
    throw new Error('Please enter your registered email address.');
  }
  const backendPromise = requestJson<ForgotPasswordResponse>(
    '/auth/forgot-password',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail })
    },
    async () => ({
      message: 'If an account is registered for this email, password reset instructions have been initiated.',
      reset_token: '',
      delivery_method: 'firebase_auth'
    })
  );

  // Trigger Firebase reset link in parallel when Firebase Auth is configured and SMTP is not handling email delivery
  const res = await backendPromise;
  if (firebaseAuth && !res.reset_token && res.delivery_method !== 'smtp_email') {
    const fbRes = await sendFirebaseResetEmail(cleanEmail).catch(() => ({ success: false, code: '' }));
    if (fbRes.success) {
      return {
        message: 'If an account is registered for this email, a password reset link has been sent via Firebase Authentication.',
        reset_token: '',
        delivery_method: 'Firebase Authentication Email'
      };
    }
  }
  return res;
}

export async function confirmPasswordReset(payload: {
  token: string;
  new_password: string;
  confirm_password: string;
}): Promise<ResetPasswordResponse> {
  return requestJson<ResetPasswordResponse>(
    '/auth/reset-password',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    },
    () => {
      throw new Error(
        'Token-based password reset requires the live FastAPI backend. If using Firebase Authentication, follow the link sent to your email.'
      );
    }
  );
}

// ==================== DOCUMENT FORENSICS API ====================

export async function analyzeDocumentFile(
  file: File,
  options?: {
    ocrLang?: string;
    clientOcr?: OcrExtractionResult;
    understanding?: DocumentUnderstandingResult;
    previewBase64?: string;
  }
): Promise<DocumentAnalysisReport> {
  const formData = new FormData();
  formData.append('file', file);
  if (options?.ocrLang) {
    formData.append('ocr_lang', options.ocrLang);
  }
  if (options?.clientOcr) {
    formData.append(
      'client_ocr_json',
      JSON.stringify({
        text: options.clientOcr.fullText,
        confidence: options.clientOcr.confidence,
        page_results: options.clientOcr.pages.map((p) => ({
          page_number: p.pageNumber,
          method: p.method,
          status: p.status,
          text: p.text,
          character_count: p.characterCount,
          confidence: p.confidence,
          error: p.error || null
        }))
      })
    );
  }

  const report = await requestJson<DocumentAnalysisReport>(
    '/documents/analyze',
    {
      method: 'POST',
      headers: getAuthHeaders(),
      body: formData
    },
    async () => {
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      const [{ sha256 }, ela] = await Promise.all([
        computeFileDigests(file),
        isPdf
          ? Promise.resolve({
              heatmapBase64: null as string | null,
              maxDivergence: 4.5,
              anomalyDetected: false,
              noiseScore: 8.0,
              clonesDetected: false,
              clonesCount: 0
            })
          : computeElaHeatmap(file)
      ]);

      const tamperRisk = isPdf
        ? 12.0
        : Math.min(
            98,
            Math.max(5, Number((ela.noiseScore * 0.65 + (ela.anomalyDetected ? 30 : 0)).toFixed(1)))
          );
      const authenticityScore = Number(Math.max(5, Math.min(96.0, 100 - tamperRisk)).toFixed(1));
      const docId = `DOC-${sha256.slice(0, 8).toUpperCase()}`;
      const dtId = `DT-${sha256.slice(8, 12).toUpperCase()}-${sha256.slice(12, 16).toUpperCase()}`;

      const clientOcr = options?.clientOcr;
      const understanding = options?.understanding;
      const extractedFieldMap: Record<string, any> = {};
      if (understanding?.extractedFields) {
        for (const f of understanding.extractedFields) {
          extractedFieldMap[f.key] = f.value;
        }
      }

      const report: DocumentAnalysisReport = {
        document_id: docId,
        dt_id: dtId,
        case_id: `CASE-${sha256.slice(16, 24).toUpperCase()}`,
        filename: file.name,
        file_type: file.type || (isPdf ? 'application/pdf' : 'image/jpeg'),
        file_size_bytes: file.size,
        category: ela.anomalyDetected ? 'Potentially Manipulated' : 'Needs Human Review',
        authenticity_score: authenticityScore,
        tamper_risk_score: tamperRisk,
        ai_generation_probability: ela.anomalyDetected ? 12.0 : 4.0,
        is_ai_generated_suspect: false,
        is_tampered_suspect: ela.anomalyDetected,
        structure_findings: isPdf
          ? {
              is_pdf: true,
              page_count: clientOcr?.totalPages || 1,
              sha256_prefix: sha256.slice(0, 16),
              client_pdfjs_extracted: true
            }
          : {
              is_pdf: false,
              sha256_prefix: sha256.slice(0, 16),
              client_ela_executed: true
            },
        image_forensics: {
          ela_max_divergence: ela.maxDivergence,
          ela_mean_divergence: Number((ela.noiseScore / 6).toFixed(2)),
          ela_anomaly_detected: ela.anomalyDetected,
          noise_inconsistency_ratio: Number((1 + ela.noiseScore / 50).toFixed(2)),
          noise_risk_score: ela.noiseScore,
          copy_move_cloning_detected: ela.clonesDetected,
          cloned_patches_count: ela.clonesCount || 0,
          ela_heatmap_base64: ela.heatmapBase64 || undefined,
          ai_generation_probability: ela.anomalyDetected ? 12.0 : 4.0
        },
        ocr_findings: {
          text: clientOcr?.fullText || '',
          character_count: clientOcr?.characterCount || 0,
          confidence_score: clientOcr?.confidence ?? null,
          language: clientOcr?.language || options?.ocrLang || 'eng',
          page_results: clientOcr?.pages || [],
          detected_fields: extractedFieldMap,
          ocr_available: Boolean(clientOcr),
          ocr_status: clientOcr ? 'AVAILABLE' : 'UNAVAILABLE'
        },
        document_understanding: understanding
          ? {
              document_type: understanding.documentType,
              extracted_fields: understanding.extractedFields,
              summary: {
                document_type: understanding.summary.documentType,
                detected_information: understanding.summary.detectedInformation,
                content_overview: understanding.summary.contentOverview,
                important_information: understanding.summary.importantInformation,
                is_uncertain: understanding.summary.isUncertain,
                uncertainty_notes: understanding.summary.uncertaintyNotes
              },
              image_understanding: understanding.imageUnderstanding
                ? {
                    visual_type: understanding.imageUnderstanding.visualType,
                    confidence: understanding.imageUnderstanding.confidence,
                    description: understanding.imageUnderstanding.description,
                    visual_elements: understanding.imageUnderstanding.visualElements,
                    text_present: understanding.imageUnderstanding.textPresent
                  }
                : null,
              authenticity_note: understanding.authenticityNote
            }
          : null,
        source_verification: {
          digital_signature_present: false,
          trusted_authority_matched: false,
          digilocker_compatible: Boolean(extractedFieldMap.document_number)
        },
        findings: [
          isPdf
            ? {
                title: 'PDF Text & Page Extraction Completed (Client PDF.js)',
                severity: 'info',
                description: `Processed ${clientOcr?.totalPages || 1} PDF page(s). Connect FastAPI backend for deep %%EOF revision & PKCS#7 digital signature verification.`,
                evidence: `SHA-256: ${sha256.slice(0, 16)}...`
              }
            : {
                title: ela.anomalyDetected
                  ? 'Localized Compression Anomaly (Client ELA)'
                  : 'Uniform Error Level Analysis (Client ELA)',
                severity: ela.anomalyDetected ? 'warning' : 'success',
                description: ela.anomalyDetected
                  ? `Canvas ELA measured max pixel divergence ${ela.maxDivergence} and noise index ${ela.noiseScore}/100.`
                  : `Canvas ELA measured uniform JPEG re-compression across image pixels (max divergence ${ela.maxDivergence}).`,
                evidence: `SHA-256: ${sha256.slice(0, 16)}... | ELA Max: ${ela.maxDivergence}`
              },
          {
            title: 'OCR & Authenticity Separation Notice',
            severity: 'info',
            description:
              'OCR text extraction reads visible text only and does not certify document authenticity. Independent forensic verification is required.',
            evidence: `OCR Engine: ${clientOcr?.engineName || 'Browser OCR'}`
          }
        ],
        ela_heatmap_base64: ela.heatmapBase64 || null,
        preview_image_base64: options?.previewBase64 || clientOcr?.previewUrls?.[0] || null,
        recommended_action: ela.anomalyDetected
          ? 'Mandatory Senior Officer Review'
          : 'Independent Officer & Registry Review Recommended',
        limitations_disclaimer:
          'OCR and client-side Canvas ELA assist officer inspection. Successful OCR does not verify document authenticity; connect FastAPI backend for full PDF PKCS#7 and 2D-FFT checks.',
        model_version: 'trustx-ocr-client-v3.0',
        analyzed_at: new Date().toISOString()
      };

      saveStoredDocument(report);
      return report;
    }
  );

  if (report) {
    saveStoredDocument(report);
    const activeUid = firebaseAuth?.currentUser?.uid;
    if (activeUid) {
      saveAnalysisHistoryToRtdb(activeUid, report).catch((err) =>
        console.warn('[RTDB] Document history sync warning:', err)
      );
      uploadDocumentToFirebaseStorage(activeUid, report.document_id, file)
        .then((storageRes) => {
          const enriched: DocumentAnalysisReport = storageRes?.success
            ? ({ ...report, storage_path: storageRes.storagePath, storage_url: storageRes.downloadUrl } as any)
            : report;
          saveStoredDocument(enriched);
          return syncDocumentReportToFirestore(enriched);
        })
        .catch((err) => console.warn('[Firebase] Document storage/Firestore sync warning:', err));

      setProcessingStatusInRtdb(activeUid, report.document_id, {
        status: 'COMPLETED',
        stage: 'completed',
        progress_percent: 100,
        filename: file.name,
        updatedAt: new Date().toISOString()
      }).catch((err) => console.warn('[RTDB] Document processing status warning:', err));
    } else {
      syncDocumentReportToFirestore(report).catch((err) =>
        console.warn('[Firestore] Document sync warning:', err)
      );
    }
  }

  return report;
}

export async function deleteDocumentReport(documentId: string): Promise<{ success: boolean; message: string }> {
  const res = await requestJson<{ success: boolean; message: string }>(
    `/documents/${encodeURIComponent(documentId)}`,
    {
      method: 'DELETE',
      headers: getAuthHeaders()
    },
    () => {
      deleteStoredDocument(documentId);
      return {
        success: true,
        message: 'Document record purged from local workspace cache.'
      };
    }
  );
  deleteStoredDocument(documentId);
  deleteDocumentFromFirestore(documentId).catch((err) =>
    console.warn('[Firestore] Document delete warning:', err)
  );
  const uid = firebaseAuth?.currentUser?.uid;
  if (uid) {
    deleteAnalysisHistoryFromRtdb(uid, documentId).catch(() => {});
  }
  return res;
}

export async function fetchDocuments(limit: number = 50): Promise<DocumentAnalysisReport[]> {
  const docs = await requestJsonStrict<DocumentAnalysisReport[]>(
    `/documents?limit=${limit}`,
    { headers: getAuthHeaders() }
  );
  saveHistorySnapshot(getHistoryCacheScopeUid(), 'documents', docs).catch(() => {});
  return docs;
}

export async function fetchDocumentReport(documentId: string): Promise<DocumentAnalysisReport> {
  return requestJson<DocumentAnalysisReport>(
    `/documents/${documentId}/report`,
    { headers: getAuthHeaders() },
    () => {
      const docs = getStoredDocuments();
      const match = docs.find((d) => d.document_id === documentId);
      if (match) return match;
      throw new Error(`Document report ${documentId} not found in demo records.`);
    }
  );
}

// ==================== WORKFLOW & CASE MANAGEMENT API ====================

export async function fetchConfig(): Promise<any> {
  return requestJson<any>('/config', { headers: getAuthHeaders() }, () => ({
    APP_NAME: 'TrustX AI',
    WEIGHT_DOCUMENT_FORENSICS: 0.35,
    WEIGHT_BIOMETRIC_LIVENESS: 0.3,
    WEIGHT_METADATA_INTEGRITY: 0.15,
    WEIGHT_CONTEXTUAL_BEHAVIOR: 0.2,
    THRESHOLD_LOW_RISK_FAST_TRACK: 85.0,
    THRESHOLD_MODERATE_RISK_REVIEW: 60.0,
    THRESHOLD_HIGH_RISK_FLAG: 40.0,
    MANDATORY_REVIEW_THRESHOLD: 85.0
  }));
}

export async function fetchCases(status?: string, riskTier?: string): Promise<CaseRecord[]> {
  const params = new URLSearchParams();
  if (status) params.append('status', status);
  if (riskTier) params.append('risk_tier', riskTier);

  const cases = await requestJsonStrict<CaseRecord[]>(
    `/cases?${params.toString()}`,
    { headers: getAuthHeaders() }
  );
  if (!status && !riskTier) {
    saveStoredCases(cases);
    saveHistorySnapshot(getHistoryCacheScopeUid(), 'cases', cases).catch(() => {});
  }
  return cases;
}

export async function fetchCase(caseId: string): Promise<CaseRecord> {
  return requestJson<CaseRecord>(`/cases/${caseId}`, { headers: getAuthHeaders() }, () => {
    const cases = getStoredCases();
    const found = cases.find((c) => c.case_id === caseId);
    if (found) return found;
    throw new Error(`Case ${caseId} not found.`);
  });
}

export async function searchCases(query: string, limit: number = 10): Promise<CaseRecord[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  return requestJson<CaseRecord[]>(
    `/cases/search?q=${encodeURIComponent(trimmed)}&limit=${limit}`,
    { headers: getAuthHeaders() },
    () => {
      const q = trimmed.toLowerCase();
      const stored = getStoredCases();
      return stored.filter((c) => {
        if (c.case_id.toLowerCase().includes(q)) return true;
        if (c.applicant_name.toLowerCase().includes(q)) return true;
        if (c.applicant_id && c.applicant_id.toLowerCase().includes(q)) return true;
        if (c.credential_type && c.credential_type.toLowerCase().includes(q)) return true;
        if (c.dt_id && c.dt_id.toLowerCase().includes(q)) return true;
        const fields = (c.assessment?.document_forensics as any)?.extracted_fields;
        if (fields && typeof fields === 'object') {
          for (const val of Object.values(fields)) {
            if (val && String(val).toLowerCase().includes(q)) return true;
          }
        }
        return false;
      }).slice(0, limit);
    }
  );
}

export async function submitCaseDecision(
  caseId: string,
  decision: ReviewAction,
  reviewerId: string,
  reviewerNotes: string,
  overrideReason?: string
): Promise<CaseRecord> {
  const res = await requestJson<CaseRecord>(
    `/cases/${caseId}/decision`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({
        decision,
        reviewer_id: reviewerId,
        reviewer_notes: reviewerNotes,
        override_reason: overrideReason
      })
    },
    () => {
      throw new Error(
        'Live FastAPI forensic backend is offline. Submitting a case decision requires backend connectivity to seal the cryptographic audit ledger.'
      );
    }
  );

  if (res) {
    syncCaseToFirestore(res).catch((e) => console.warn('[Firestore] Case sync warning:', e));
    logAuditToFirestore({
      event_type: 'CASE_DECISION_SUBMITTED',
      case_id: caseId,
      decision,
      reviewer_id: reviewerId,
      reviewer_notes: reviewerNotes,
      override_reason: overrideReason,
      timestamp: Date.now() / 1000,
      iso_time: new Date().toISOString()
    }).catch((e) => console.warn('[Firestore] Audit sync warning:', e));
  }

  return res;
}

export async function fetchAuditChain(): Promise<AuditBlock[]> {
  return requestJson<AuditBlock[]>('/audit/chain', { headers: getAuthHeaders() }, () =>
    getStoredAuditChain()
  );
}

export async function verifyAuditLedger(): Promise<{
  is_valid: boolean;
  total_blocks: number;
  broken_at_index: number | null;
  message: string;
}> {
  return requestJson<{
    is_valid: boolean;
    total_blocks: number;
    broken_at_index: number | null;
    message: string;
  }>(
    '/audit/verify',
    {
      method: 'POST',
      headers: getAuthHeaders()
    },
    () => {
      const chain = getStoredAuditChain();
      if (!chain || chain.length === 0) {
        return {
          is_valid: false,
          total_blocks: 0,
          broken_at_index: 0,
          message: 'Audit ledger is empty; no genesis block found.'
        };
      }
      for (let i = 0; i < chain.length; i++) {
        const block = chain[i];
        if (!block.block_hash || block.index !== i) {
          return {
            is_valid: false,
            total_blocks: chain.length,
            broken_at_index: i,
            message: `Chain integrity failure at block #${i}: invalid index or missing block hash.`
          };
        }
        if (i > 0 && block.previous_hash !== chain[i - 1].block_hash) {
          return {
            is_valid: false,
            total_blocks: chain.length,
            broken_at_index: i,
            message: `Hash link mismatch at block #${i}: previous_hash does not match block #${i - 1}.`
          };
        }
      }
      return {
        is_valid: true,
        total_blocks: chain.length,
        broken_at_index: null,
        message: `Local hash-link sequence verified intact across ${chain.length} cached blocks (FastAPI backend offline for full server-side HMAC verification).`
      };
    }
  );
}

export async function fetchSyntheticPersonas(): Promise<SyntheticPersona[]> {
  return requestJson<SyntheticPersona[]>(
    '/synthetic/personas',
    { headers: getAuthHeaders() },
    () => []
  );
}

export async function runSyntheticScenario(personaId: string): Promise<CaseRecord> {
  return requestJson<CaseRecord>(
    `/synthetic/run-scenario/${personaId}`,
    {
      method: 'POST',
      headers: getAuthHeaders()
    },
    () => {
      throw new Error('Live FastAPI backend is offline. Connect your backend URL in Settings → Backend API Gateway.');
    }
  );
}

export async function generateAllScenarios(): Promise<{ message: string; case_ids: string[] }> {
  return requestJson<{ message: string; case_ids: string[] }>(
    '/synthetic/generate-all',
    {
      method: 'POST',
      headers: getAuthHeaders()
    },
    () => {
      throw new Error('Live FastAPI backend is offline. Connect your backend URL in Settings → Backend API Gateway.');
    }
  );
}

export async function submitAssessment(formData: FormData): Promise<CaseRecord> {
  const createdCase = await requestJson<CaseRecord>(
    '/assess',
    {
      method: 'POST',
      headers: getAuthHeaders(),
      body: formData
    },
    () => {
      const base = getApiBase();
      if (base.startsWith('http://') || base.startsWith('https://')) {
        throw new Error(
          `Backend at ${base} is temporarily unreachable or waking up from free-tier sleep. Wait ~30 seconds and retry.`
        );
      }
      throw new Error(
        'Live FastAPI forensic backend is offline. Connect your backend URL in Settings → Backend API Gateway to run real biometric matching, OCR, and multi-modal trust assessment (simulated scores disabled).'
      );
    }
  );

  if (createdCase?.case_id) {
    const existing = getStoredCases();
    saveStoredCases([createdCase, ...existing.filter((c) => c.case_id !== createdCase.case_id)]);
    syncCaseToFirestore(createdCase).catch((e) => console.warn('[Firestore] New case sync warning:', e));
    const uid = firebaseAuth?.currentUser?.uid;
    if (uid) {
      saveAnalysisHistoryToRtdb(uid, {
        ...createdCase,
        report_id: createdCase.case_id,
        filename: `${createdCase.applicant_name} (${createdCase.credential_type})`,
        media_type: 'identity_verification',
        primary_category: createdCase.assessment?.risk_tier || 'PENDING',
        trust_score: createdCase.assessment?.digital_trust_score ?? 0,
        summary_findings: createdCase.assessment?.natural_language_explanation
          ? [createdCase.assessment.natural_language_explanation]
          : []
      }).catch(() => {});
    }
  }

  return createdCase;
}

export async function verifyCrossField(formData: FormData): Promise<CrossFieldVerifyResponse> {
  return requestJson<CrossFieldVerifyResponse>(
    '/verify/cross-field',
    {
      method: 'POST',
      headers: getAuthHeaders(),
      body: formData
    },
    () => {
      throw new Error(
        'Live FastAPI forensic backend is offline. Cross-field OCR & biometric verification requires the backend server (simulated 100% match disabled).'
      );
    }
  );
}

export async function getCaseIdentityVerification(caseId: string): Promise<IdentityVerificationResult> {
  return requestJson<IdentityVerificationResult>(
    `/cases/${caseId}/identity-verification`,
    { headers: getAuthHeaders() },
    () => {
      const cases = getStoredCases();
      const c = cases.find((item) => item.case_id === caseId);
      if (c && c.identity_verification) {
        return c.identity_verification;
      }
      throw new Error(`Identity verification record not available for case ${caseId}`);
    }
  );
}

export async function fetchDashboardSummary(): Promise<DashboardSummary> {
  return requestJson<DashboardSummary>(
    '/dashboard',
    { headers: getAuthHeaders() },
    () => {
      const cases = getStoredCases();
      const chain = getStoredAuditChain();

      const total = cases.length;
      const pending = cases.filter((c) => c.status === 'PENDING').length;
      const verified = cases.filter((c) => c.status === 'APPROVED').length;
      const flagged = cases.filter((c) => c.status === 'REJECTED' || c.assessment?.risk_tier === 'CRITICAL_ANOMALY').length;

      const sumScores = cases.reduce((acc, c) => acc + (c.assessment?.digital_trust_score ?? 0), 0);
      const avg = total > 0 ? Number((sumScores / total).toFixed(1)) : 0;

      // Build real trend series grouped by ISO date from actual cases
      const buckets = new Map<string, { totalScore: number; verified: number; flagged: number; count: number }>();
      for (const c of cases) {
        const rawDate = c.created_at || (c as any).timestamp || new Date().toISOString();
        const dateKey = String(rawDate).slice(0, 10);
        const existing = buckets.get(dateKey) || { totalScore: 0, verified: 0, flagged: 0, count: 0 };
        existing.count += 1;
        existing.totalScore += c.assessment?.digital_trust_score ?? 0;
        if (c.status === 'APPROVED') existing.verified += 1;
        if (c.status === 'REJECTED' || c.assessment?.risk_tier === 'CRITICAL_ANOMALY') existing.flagged += 1;
        buckets.set(dateKey, existing);
      }

      const trend_series = Array.from(buckets.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-7)
        .map(([date, stats]) => ({
          date,
          trustScore: Number((stats.totalScore / Math.max(1, stats.count)).toFixed(1)),
          verifiedCount: stats.verified,
          anomalyCount: stats.flagged
        }));

      return {
        total_cases: total,
        pending_cases: pending,
        verified_cases: verified,
        flagged_cases: flagged,
        average_trust_score: avg,
        trend_series,
        modules: [],
        audit_blocks_count: chain.length,
        is_audit_chain_valid: chain.length > 0,
        app_version: '1.0.0',
        environment: 'offline'
      };
    }
  );
}

export async function updateConfig(configData: any): Promise<any> {
  return requestJson<any>(
    '/config',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(configData)
    },
    () => {
      if (typeof window !== 'undefined') {
        localStorage.setItem('trustx_demo_config', JSON.stringify(configData));
      }
      return {
        message: 'Configuration parameters saved to local demo store.',
        config: configData
      };
    }
  );
}

export async function simulateDigiLocker(payload: {
  applicant_name: string;
  credential_type?: string;
  document_number: string;
  consent_given: boolean;
  simulate_outcome?: string;
}): Promise<DigiLockerSimulateResponse> {
  return requestJson<DigiLockerSimulateResponse>(
    '/digilocker/simulate',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(payload)
    },
    () => {
      throw new Error(
        'Live FastAPI backend is offline. Institutional DigiLocker attestation cannot be verified without backend connectivity.'
      );
    }
  );
}

export async function getDigiLockerStatus(): Promise<{
  configured: boolean;
  endpoint: string;
  status: string;
  message: string;
}> {
  return requestJson<{
    configured: boolean;
    endpoint: string;
    status: string;
    message: string;
  }>(
    '/digilocker/status',
    {
      method: 'GET',
      headers: getAuthHeaders()
    },
    () => ({
      configured: false,
      endpoint: 'https://api.digitallocker.gov.in/public/oauth2/1/token',
      status: 'Not configured',
      message:
        'DigiLocker credentials not configured. Official government gateway requires authorized institutional API credentials from MeitY / UIDAI.'
    })
  );
}

export async function attachEvidence(caseId: string, formData: FormData): Promise<any> {
  return requestJson<any>(
    `/cases/${caseId}/evidence`,
    {
      method: 'POST',
      headers: getAuthHeaders(),
      body: formData
    },
    () => {
      throw new Error('Live FastAPI backend is offline. Attaching case evidence requires backend connectivity.');
    }
  );
}

export async function generateComplianceReport(payload: {
  title: string;
  report_type?: string;
  period?: string;
  format?: string;
  status_filter?: string;
}): Promise<any> {
  return requestJson<any>(
    '/reports/generate',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(payload)
    },
    () => {
      throw new Error('Live FastAPI backend is offline. Compliance report generation requires backend connectivity.');
    }
  );
}

// ==================== MEDIA AUTHENTICITY & FORENSICS API CLIENT ====================

export async function analyzeMedia(
  file: File,
  options?: {
    analysis_mode?: 'image' | 'video' | 'document' | 'auto';
    ocr_lang?: string;
    applicant_name?: string;
    credential_type?: string;
    document_number?: string;
    consent_given?: boolean;
  }
): Promise<{
  success: boolean;
  status: 'COMPLETED' | 'QUEUED';
  media_type: string;
  report?: MediaAnalysisReport;
  job?: MediaJobInfo;
}> {
  const formData = new FormData();
  formData.append('file', file);
  if (options?.analysis_mode) formData.append('analysis_mode', options.analysis_mode);
  if (options?.ocr_lang) formData.append('ocr_lang', options.ocr_lang);
  if (options?.applicant_name) formData.append('applicant_name', options.applicant_name);
  if (options?.credential_type) formData.append('credential_type', options.credential_type);
  if (options?.document_number) formData.append('document_number', options.document_number);
  formData.append('consent_given', String(options?.consent_given ?? true));

  const res = await requestJson<{
    success: boolean;
    status: 'COMPLETED' | 'QUEUED';
    media_type: string;
    report?: MediaAnalysisReport;
    job?: MediaJobInfo;
  }>(
    '/analysis/analyze',
    {
      method: 'POST',
      headers: {
        ...getAuthHeaders()
      },
      body: formData
    },
    () => {
      const base = getApiBase();
      if (base.startsWith('http://') || base.startsWith('https://')) {
        throw new Error(
          `Backend at ${base} is temporarily unreachable or waking up from free-tier sleep. Wait ~30 seconds and retry.`
        );
      }
      throw new Error(
        'Live FastAPI forensic backend is offline. Connect your Render backend URL in Settings → Backend API Gateway to run real Gemini image/video/document analysis and server OCR.'
      );
    }
  );

  if (res?.report) {
    saveReportToLocalCache(res.report);
    syncMediaReportToFirestore(res.report).catch((e) => console.warn('[Firestore] Media sync warning:', e));
    const uid = firebaseAuth?.currentUser?.uid;
    if (uid) {
      saveAnalysisHistoryToRtdb(uid, res.report).catch(() => {});
    }
  }

  return res;
}

export async function getMediaJob(jobId: string): Promise<{ job: MediaJobInfo; report: MediaAnalysisReport | null }> {
  return requestJson<{ job: MediaJobInfo; report: MediaAnalysisReport | null }>(
    `/media/jobs/${jobId}`,
    {
      method: 'GET',
      headers: {
        ...getAuthHeaders()
      }
    },
    () => {
      throw new Error(
        'Live FastAPI backend is offline. Video job polling and Gemini video analysis require backend connectivity.'
      );
    }
  );
}

export async function getMediaReport(reportId: string): Promise<{ report: MediaAnalysisReport }> {
  return requestJson<{ report: MediaAnalysisReport }>(
    `/media/reports/${reportId}`,
    {
      method: 'GET',
      headers: {
        ...getAuthHeaders()
      }
    },
    () => {
      const rep = getReportFromLocalCache(reportId);
      if (rep) return { report: rep };
      throw new Error(`Report '${reportId}' not found.`);
    }
  );
}

export async function getMediaHistory(
  limit: number = 50,
  mediaType?: string,
  search?: string,
  category?: string
): Promise<{ reports: MediaAnalysisReport[]; count: number }> {
  const query = new URLSearchParams();
  query.set('limit', String(limit));
  if (mediaType) query.set('media_type', mediaType);
  if (search) query.set('search', search);
  if (category) query.set('category', category);

  const res = await requestJsonStrict<{ reports: MediaAnalysisReport[]; count: number }>(
    `/media/history?${query.toString()}`,
    {
      method: 'GET',
      headers: {
        ...getAuthHeaders()
      }
    }
  );
  if (!mediaType && !search && !category) {
    saveHistorySnapshot(getHistoryCacheScopeUid(), 'media_reports', res.reports || []).catch(() => {});
  }
  return res;
}

export async function deleteMediaReport(analysisId: string): Promise<{ success: boolean; message: string }> {
  const res = await requestJson<{ success: boolean; message: string }>(
    `/media/history/${encodeURIComponent(analysisId)}`,
    {
      method: 'DELETE',
      headers: {
        ...getAuthHeaders()
      }
    },
    () => {
      const deleted = deleteReportFromLocalCache(analysisId);
      return {
        success: true,
        message: deleted ? `Report '${analysisId}' deleted from local repository.` : `Report deleted.`
      };
    }
  );
  deleteReportFromLocalCache(analysisId);
  deleteMediaReportFromFirestore(analysisId).catch((err) =>
    console.warn('[Firestore] Media delete warning:', err)
  );
  const uid = firebaseAuth?.currentUser?.uid;
  if (uid) {
    deleteAnalysisHistoryFromRtdb(uid, analysisId).catch(() => {});
  }
  return res;
}

export async function getMediaEngineReady(): Promise<any> {
  return requestJson<any>(
    '/analysis/health',
    {
      method: 'GET',
      headers: {
        ...getAuthHeaders()
      }
    },
    () => ({
      status: 'offline',
      backend: false,
      alternative_model_active: false,
      ocr_engine: { available: true, engine: 'Browser Tesseract.js & PDF.js OCR Engine' },
      gemini_ai: {
        configured: false,
        status: 'backend_required',
        model: 'gemini-4-hydrogen'
      },
      ai_detection_engine: {
        status: 'OFFLINE',
        active_model: 'Browser OCR Active (Connect Backend for Gemini AI)',
        mode: 'Backend URL Required for Live Gemini & Biometrics'
      },
      store: 'realtime_database_and_firestore'
    })
  );
}

export function getMediaReportPdfUrl(reportId: string): string {
  const base = getApiBase();
  return `${base}/media/reports/${reportId}/pdf`;
}

export async function reviewMediaReport(
  reportId: string,
  review: MediaReviewRequest
): Promise<MediaReviewResponse> {
  return requestJson<MediaReviewResponse>(
    `/media/reports/${reportId}/review`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(review)
    },
    () => {
      const rep = getReportFromLocalCache(reportId);
      if (!rep) throw new Error(`Report '${reportId}' not found.`);
      rep.review_status = review.review_action as any;
      rep.review_notes = review.notes;
      rep.reviewed_by = review.reviewer_name;
      rep.reviewed_at = new Date().toISOString().replace('T', ' ').slice(0, 19) + 'Z';
      saveReportToLocalCache(rep);
      syncMediaReportToFirestore(rep).catch((err) =>
        console.warn('[Firestore] Media review sync warning:', err)
      );
      return {
        success: true,
        report_id: reportId,
        review_status: review.review_action,
        updated_report: rep
      };
    }
  );
}

// ==================== APPLICANT PORTAL, VERIFICATION & CERTIFICATE API ====================

export async function fetchMyVerifications(): Promise<ApplicantVerificationRecord[]> {
  const list = await requestJsonStrict<ApplicantVerificationRecord[]>(
    '/applicant/verifications',
    { headers: getAuthHeaders() }
  );
  saveHistorySnapshot(getHistoryCacheScopeUid(), 'verifications', list).catch(() => {});
  return list;
}

export async function saveVerificationDraft(payload: {
  application_id?: string;
  applicant_name: string;
  date_of_birth?: string;
  gender?: string;
  phone?: string;
  nationality?: string;
  credential_type: string;
  document_number: string;
  consent_given: boolean;
}): Promise<ApplicantVerificationRecord> {
  const res = await requestJson<ApplicantVerificationRecord>(
    '/applicant/verifications/draft',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(payload)
    },
    () => {
      throw new Error('Live TrustX AI backend is required to save verification drafts securely.');
    }
  );
  syncVerificationToFirestore(res, res.applicant_uid).catch(() => {});
  return res;
}

export async function submitApplicantVerification(formData: FormData): Promise<ApplicantVerificationRecord> {
  const res = await requestJson<ApplicantVerificationRecord>(
    '/applicant/verifications/submit',
    {
      method: 'POST',
      headers: getAuthHeaders(),
      body: formData
    },
    () => {
      throw new Error(
        'Live TrustX AI backend is offline. Real OCR extraction, biometric matching, and TID/token generation require backend connectivity.'
      );
    }
  );
  if (res?.application_id) {
    syncVerificationToFirestore(res, res.applicant_uid).catch(() => {});
  }
  return res;
}

export async function downloadVerificationCertificatePdf(applicationId: string): Promise<Blob> {
  const base = getApiBase();
  const headers = new Headers(getAuthHeaders());
  if (firebaseAuth?.currentUser) {
    const fresh = await firebaseAuth.currentUser.getIdToken().catch(() => null);
    if (fresh) {
      headers.set('Authorization', `Bearer ${fresh}`);
    }
  }
  const appCheckTok = await getAppCheckTokenSafe().catch(() => null);
  if (appCheckTok?.ok && appCheckTok.token) {
    headers.set('X-Firebase-AppCheck', appCheckTok.token);
  }
  const res = await fetch(`${base}/applicant/verifications/${encodeURIComponent(applicationId)}/certificate/pdf`, {
    method: 'GET',
    headers
  });
  if (!res.ok) {
    let errText = `Unable to download certificate (HTTP ${res.status})`;
    try {
      const json = await res.json();
      if (json?.detail) errText = json.detail;
    } catch {}
    throw new Error(errText);
  }
  return await res.blob();
}

export async function fetchOfficerVerifications(statusFilter?: string): Promise<OfficerVerificationRecord[]> {
  const q = statusFilter ? `?status_filter=${encodeURIComponent(statusFilter)}` : '';
  return requestJsonStrict<OfficerVerificationRecord[]>(
    `/officer/verifications${q}`,
    { headers: getAuthHeaders() }
  );
}

export async function submitOfficerVerificationDecision(
  applicationId: string,
  payload: {
    status: ApplicantVerificationStatus;
    applicant_feedback?: string;
    internal_reviewer_notes?: string;
  }
): Promise<OfficerVerificationRecord> {
  const res = await requestJson<OfficerVerificationRecord>(
    `/officer/verifications/${encodeURIComponent(applicationId)}/decision`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(payload)
    },
    () => {
      throw new Error('Live TrustX AI backend is required to record authorized officer decisions.');
    }
  );
  if (res?.application_id) {
    syncVerificationToFirestore(res, res.applicant_uid).catch(() => {});
    if (res.token_id) {
      syncPublicVerificationToFirestore(res).catch(() => {});
    }
  }
  return res;
}

export async function revokeOfficerVerification(
  applicationId: string,
  payload: { reason: string; internal_reviewer_notes?: string }
): Promise<OfficerVerificationRecord> {
  const res = await requestJson<OfficerVerificationRecord>(
    `/officer/verifications/${encodeURIComponent(applicationId)}/revoke`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(payload)
    },
    () => {
      throw new Error('Live TrustX AI backend is required to revoke an issued certificate.');
    }
  );
  if (res?.application_id) {
    syncVerificationToFirestore(res, res.applicant_uid).catch(() => {});
    if (res.token_id) {
      syncPublicVerificationToFirestore(res).catch(() => {});
    }
  }
  return res;
}

export async function downloadOfficerCertificatePdf(applicationId: string): Promise<Blob> {
  const base = getApiBase();
  const headers = new Headers(getAuthHeaders());
  if (firebaseAuth?.currentUser) {
    const fresh = await firebaseAuth.currentUser.getIdToken().catch(() => null);
    if (fresh) {
      headers.set('Authorization', `Bearer ${fresh}`);
    }
  }
  const appCheckTok = await getAppCheckTokenSafe().catch(() => null);
  if (appCheckTok?.ok && appCheckTok.token) {
    headers.set('X-Firebase-AppCheck', appCheckTok.token);
  }
  const res = await fetch(`${base}/officer/verifications/${encodeURIComponent(applicationId)}/certificate/pdf`, {
    method: 'GET',
    headers
  });
  if (!res.ok) {
    let errText = `Unable to download certificate (HTTP ${res.status})`;
    try {
      const json = await res.json();
      if (json?.detail) errText = json.detail;
    } catch {}
    throw new Error(errText);
  }
  return await res.blob();
}

export async function verifyPublicToken(
  tokenOrTid: string,
  certId?: string
): Promise<PublicTokenVerificationResult> {
  const clean = tokenOrTid.trim();
  const cleanCertId = certId?.trim();
  const qs = cleanCertId ? `?id=${encodeURIComponent(cleanCertId)}` : '';
  return requestJson<PublicTokenVerificationResult>(
    `/verify/token/${encodeURIComponent(clean)}${qs}`,
    {},
    async () => {
      const fsData = await lookupPublicVerificationInFirestore(clean);
      if (!fsData) {
        return {
          valid: false,
          status: 'Not Found',
          issuer: 'TrustX AI – Digital Identity Verification Authority',
          scope: 'No verification record found for the provided token or TrustX ID.',
          disclaimer:
            'Verification Scope Disclaimer: Real-time backend verification is currently offline; only published public verification snapshots were checked.'
        };
      }
      if (cleanCertId && fsData.certificate_id && cleanCertId !== fsData.certificate_id) {
        return {
          valid: false,
          status: 'Invalid',
          issuer: 'TrustX AI – Digital Identity Verification Authority',
          scope: 'Certificate identifier does not match the verification token.',
          disclaimer:
            'Verification Scope Disclaimer: Certificate parameter mismatch detected.'
        };
      }
      const isValid = fsData.status === 'Verified' && !fsData.revoked;
      return {
        valid: isValid,
        status: fsData.revoked ? 'Revoked' : fsData.status || 'Under Review',
        tid: fsData.tid || null,
        token_id: fsData.token_id || clean,
        certificate_id: fsData.certificate_id || null,
        verified_name: isValid ? fsData.verified_name || null : null,
        credential_type: fsData.credential_type || null,
        verification_date: fsData.issued_at || null,
        integrity_hash: fsData.integrity_hash || null,
        issuer: 'TrustX AI – Digital Identity Verification Authority',
        scope: fsData.scope || 'Document OCR, Biometric Liveness & Authorized Officer Review',
        disclaimer:
          'Verification Scope Disclaimer: This TrustX AI verification record confirms that the holder passed multi-modal identity verification and authorized officer approval.'
      };
    }
  );
}

export async function fetchMyEmails(limit: number = 25): Promise<{
  emails: EmailOutboxItem[];
  count: number;
  smtp_configured: boolean;
}> {
  return requestJson<{ emails: EmailOutboxItem[]; count: number; smtp_configured: boolean }>(
    `/notifications/emails?limit=${limit}`,
    { headers: getAuthHeaders() },
    () => ({ emails: [], count: 0, smtp_configured: false })
  );
}

export async function fetchOfficerEmails(limit: number = 50): Promise<{
  emails: EmailOutboxItem[];
  count: number;
  smtp_configured: boolean;
}> {
  return requestJson<{ emails: EmailOutboxItem[]; count: number; smtp_configured: boolean }>(
    `/officer/emails?limit=${limit}`,
    { headers: getAuthHeaders() },
    () => ({ emails: [], count: 0, smtp_configured: false })
  );
}

export async function retryOfficerEmails(emailId?: string): Promise<{
  smtp_configured: boolean;
  attempted: number;
  sent: number;
  failed: number;
  pending_remaining: number;
  message: string;
}> {
  const qs = emailId ? `?email_id=${encodeURIComponent(emailId)}` : '';
  return requestJson(
    `/officer/emails/retry${qs}`,
    {
      method: 'POST',
      headers: getAuthHeaders()
    },
    () => {
      throw new Error('Live TrustX AI backend is required to retry email delivery.');
    }
  );
}

/**
 * Fetch a protected identity file (/api/files/{kind}/{filename}) with the active
 * Bearer token and App Check header, returning a revocable browser Blob URL.
 */
export async function fetchAuthenticatedFileBlobUrl(fileUrl: string): Promise<string> {
  if (!fileUrl) throw new Error('Missing file URL.');
  if (fileUrl.startsWith('data:') || fileUrl.startsWith('blob:')) {
    return fileUrl;
  }

  const base = getApiBase();
  let resolvedUrl = fileUrl;
  if (fileUrl.startsWith('/api/')) {
    const cleanBase = base.endsWith('/api') ? base.slice(0, -4) : base;
    resolvedUrl = `${cleanBase}${fileUrl}`;
  } else if (!fileUrl.startsWith('http://') && !fileUrl.startsWith('https://')) {
    resolvedUrl = `${base}${fileUrl.startsWith('/') ? '' : '/'}${fileUrl}`;
  }

  const headers = new Headers(getAuthHeaders());
  const currentBearer = headers.get('Authorization')?.replace(/^Bearer\s+/i, '').trim() || getAuthToken();
  if (firebaseAuth?.currentUser && !isLocalJwtToken(currentBearer)) {
    const fresh = await firebaseAuth.currentUser.getIdToken().catch(() => null);
    if (fresh) {
      headers.set('Authorization', `Bearer ${fresh}`);
    }
  }
  const appCheckTok = await getAppCheckTokenSafe().catch(() => null);
  if (appCheckTok?.ok && appCheckTok.token) {
    headers.set('X-Firebase-AppCheck', appCheckTok.token);
  }

  const res = await fetch(resolvedUrl, { method: 'GET', headers });
  if (!res.ok) {
    throw new Error(`Unable to load protected file (HTTP ${res.status}).`);
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
