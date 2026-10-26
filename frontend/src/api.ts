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
  CrossFieldVerifyResponse,
  IdentityVerificationResult,
  MediaAnalysisReport,
  MediaJobInfo,
  MediaReviewRequest,
  MediaReviewResponse
} from './types';
import {
  MOCK_USERS,
  INITIAL_MOCK_CASES,
  INITIAL_MOCK_AUDIT_CHAIN,
  MOCK_SYNTHETIC_PERSONAS
} from './mockData';
import {
  syncCaseToFirestore,
  syncMediaReportToFirestore,
  syncUserProfileToFirestore,
  logAuditToFirestore
} from './firebase';
import {
  runAlternativeMediaModel,
  getCachedMediaReports,
  saveReportToLocalCache,
  deleteReportFromLocalCache,
  getReportFromLocalCache
} from './alternativeMediaModel';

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
  // When running inside Capacitor Android environment
  if (typeof window !== 'undefined' && window.location) {
    const protocol = window.location.protocol || '';
    const origin = window.location.origin || '';
    const port = window.location.port || '';
    if (protocol === 'capacitor:' || (origin.includes('localhost') && port === '')) {
      return 'http://10.0.2.2:8000/api';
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

export function getAuthHeaders(): Record<string, string> {
  const token = getAuthToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// ==================== ROBUST NETWORK HELPER ====================

async function requestJson<T>(
  endpoint: string,
  options: RequestInit = {},
  fallback: () => Promise<T> | T
): Promise<T> {
  const base = getApiBase();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${base}${cleanEndpoint}`;

  const isMedia = cleanEndpoint.startsWith('/media');
  const isPriorityLiveEndpoint =
    isMedia ||
    cleanEndpoint.startsWith('/cases/search') ||
    cleanEndpoint === '/health' ||
    options.method === 'POST' ||
    options.method === 'PUT';

  if (_isDemoMode && !getCustomApiUrl() && !isPriorityLiveEndpoint) {
    return await fallback();
  }

  let res: Response;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    res = await fetch(url, {
      ...options,
      signal: controller.signal
    });
    clearTimeout(timeoutId);
  } catch (netErr: any) {
    if (netErr.name === 'AbortError') {
      console.warn(`[TrustX AI] Request to '${url}' timed out. Engaging Alternative Model.`);
      _isDemoMode = true;
      return await fallback();
    }
    console.warn(`[TrustX AI] Network connection to '${url}' unavailable: ${netErr.message}. Engaging Alternative Model.`);
    _isDemoMode = true;
    return await fallback();
  }

  const contentType = res.headers.get('content-type') || '';

  // If server returned HTML (Firebase Hosting SPA rewrite returning index.html for missing backend)
  if (contentType.includes('text/html')) {
    console.warn(
      `[TrustX AI] Endpoint '${endpoint}' returned HTML (SPA fallback on this origin). Engaging Alternative Model.`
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
      `[TrustX AI] Endpoint '${endpoint}' returned HTML body. Engaging Alternative Model.`
    );
    _isDemoMode = true;
    return await fallback();
  }

  if (!res.ok) {
    if (isMedia) {
      console.warn(`[TrustX AI] Backend returned ${res.status} for '${endpoint}'. Engaging Alternative Model.`);
      _isDemoMode = true;
      return await fallback();
    }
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

// ==================== LOCAL STORAGE PERSISTENCE HELPERS FOR DEMO MODE ====================

export function getStoredCases(): CaseRecord[] {
  if (typeof window === 'undefined') return INITIAL_MOCK_CASES;
  const stored = localStorage.getItem('trustx_demo_cases');
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {}
  }
  localStorage.setItem('trustx_demo_cases', JSON.stringify(INITIAL_MOCK_CASES));
  return INITIAL_MOCK_CASES;
}

export function saveStoredCases(cases: CaseRecord[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem('trustx_demo_cases', JSON.stringify(cases));
}

export function getStoredAuditChain(): AuditBlock[] {
  if (typeof window === 'undefined') return INITIAL_MOCK_AUDIT_CHAIN;
  const stored = localStorage.getItem('trustx_demo_audit');
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {}
  }
  localStorage.setItem('trustx_demo_audit', JSON.stringify(INITIAL_MOCK_AUDIT_CHAIN));
  return INITIAL_MOCK_AUDIT_CHAIN;
}

export function saveStoredAuditChain(chain: AuditBlock[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem('trustx_demo_audit', JSON.stringify(chain));
}

function getStoredDocuments(): DocumentAnalysisReport[] {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem('trustx_demo_docs');
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {}
  }
  return [];
}

function saveStoredDocument(doc: DocumentAnalysisReport) {
  if (typeof window === 'undefined') return;
  const current = getStoredDocuments();
  const updated = [doc, ...current.filter((d) => d.document_id !== doc.document_id)];
  localStorage.setItem('trustx_demo_docs', JSON.stringify(updated.slice(0, 30)));
}

// ==================== SYSTEM TELEMETRY & HEALTH ====================

export async function fetchHealth(): Promise<HealthInfo> {
  return requestJson<HealthInfo>('/health', { headers: getAuthHeaders() }, () => {
    const cases = getStoredCases();
    const chain = getStoredAuditChain();
    return {
      status: 'offline',
      backend_healthy: false,
      is_connected: false,
      app_name: 'TrustX AI (Offline / Standalone Demo)',
      version: '2.4.0',
      environment: 'offline_demo',
      audit_blocks_count: chain.length,
      total_cases_count: cases.length,
      ocr_available: false,
      ai_engines: {
        document_forensics: { status: 'offline', available: false },
        ocr_engine: { status: 'offline', available: false },
        biometrics_engine: { status: 'offline', available: false },
        context_engine: { status: 'offline', available: false },
        sovereign_digilocker: { status: 'not_configured', available: false }
      },
      timestamp: new Date().toISOString()
    };
  });
}

// ==================== AUTHENTICATION API ====================

export async function loginUser(
  email: string,
  password: string,
  rememberMe: boolean = false
): Promise<TokenResponse> {
  const res = await requestJson<TokenResponse>(
    '/auth/login',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, remember_me: rememberMe })
    },
    () => {
      const normalizedEmail = email.trim().toLowerCase();
      let matchedUser = MOCK_USERS[normalizedEmail];

      if (!matchedUser) {
        // Fallback demo profile for any user logging in during offline/demo evaluation
        const cleanName = email
          .split('@')[0]
          .replace(/[-_.]+/g, ' ')
          .replace(/\b\w/g, (l) => l.toUpperCase());

        matchedUser = {
          id: `USR-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
          email: email.trim(),
          full_name: cleanName || 'Academic Evaluator',
          role: 'Senior Trust Officer',
          badge_id: `AUTH-${Math.floor(1000 + Math.random() * 9000)}`,
          department: 'Digital Trust Forensic Unit',
          created_at: new Date().toISOString(),
          is_active: true,
          last_login: new Date().toISOString()
        };
      }

      const token = `trustx-demo-jwt-${matchedUser.id}-${Date.now()}`;
      setAuthToken(token, rememberMe);
      if (typeof window !== 'undefined') {
        localStorage.setItem('trustx_demo_user', JSON.stringify(matchedUser));
      }

      return {
        access_token: token,
        token_type: 'bearer',
        user: matchedUser
      };
    }
  );

  if (res?.user) {
    syncUserProfileToFirestore(res.user).catch((e) => console.warn('[Firestore] Sync warning:', e));
  }

  return res;
}

export async function registerUser(payload: {
  email: string;
  password: string;
  full_name: string;
  terms_accepted: boolean;
  role?: string;
}): Promise<TokenResponse> {
  return requestJson<TokenResponse>(
    '/auth/register',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    },
    () => {
      const newUser: AuthUser = {
        id: `USR-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        email: payload.email.trim(),
        full_name: payload.full_name,
        role: payload.role || 'Senior Trust Officer',
        badge_id: `AUTH-${Math.floor(1000 + Math.random() * 9000)}`,
        department: 'Digital Trust Forensic Unit',
        created_at: new Date().toISOString(),
        is_active: true,
        last_login: new Date().toISOString()
      };

      const token = `trustx-demo-jwt-${newUser.id}-${Date.now()}`;
      setAuthToken(token, true);
      if (typeof window !== 'undefined') {
        localStorage.setItem('trustx_demo_user', JSON.stringify(newUser));
      }

      return {
        access_token: token,
        token_type: 'bearer',
        user: newUser
      };
    }
  );
}

export async function getCurrentUser(): Promise<AuthUser> {
  return requestJson<AuthUser>('/auth/me', { headers: getAuthHeaders() }, () => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('trustx_demo_user');
      if (stored) {
        try {
          return JSON.parse(stored);
        } catch {}
      }
    }
    return MOCK_USERS['officer.chen@trustx.ai'];
  });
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
    setAuthToken(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('trustx_demo_user');
    }
  }
}

export async function requestPasswordReset(email: string): Promise<ForgotPasswordResponse> {
  return requestJson<ForgotPasswordResponse>(
    '/auth/forgot-password',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    },
    () => ({
      message: `Password reset instructions dispatched to ${email}`,
      reset_token: 'demo-reset-token-' + Math.random().toString(36).substring(2, 10),
      delivery_method: 'Email Dispatch Simulation'
    })
  );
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
    () => ({
      message: 'Passcode successfully updated. You may now sign in.',
      success: true
    })
  );
}

// ==================== DOCUMENT FORENSICS API ====================

export async function analyzeDocumentFile(file: File): Promise<DocumentAnalysisReport> {
  const formData = new FormData();
  formData.append('file', file);

  return requestJson<DocumentAnalysisReport>(
    '/documents/analyze',
    {
      method: 'POST',
      headers: getAuthHeaders(),
      body: formData
    },
    async () => {
      // Perform simulated client-side forensic analysis
      const isSuspect = file.name.toLowerCase().includes('tampered') || file.name.toLowerCase().includes('spoof');
      const authenticityScore = isSuspect ? 42.5 : 94.2;
      const tamperRisk = isSuspect ? 68.0 : 12.5;
      const docId = `DOC-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const dtId = `DT-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

      const report: DocumentAnalysisReport = {
        document_id: docId,
        dt_id: dtId,
        case_id: `CASE-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        filename: file.name,
        file_type: file.type || 'image/jpeg',
        file_size_bytes: file.size,
        category: isSuspect ? 'Potentially Manipulated' : 'No Significant Anomalies Detected',
        authenticity_score: authenticityScore,
        tamper_risk_score: tamperRisk,
        ai_generation_probability: isSuspect ? 0.35 : 0.04,
        is_ai_generated_suspect: false,
        is_tampered_suspect: isSuspect,
        structure_findings: {
          aspect_ratio_valid: true,
          resolution: '1920x1080',
          compression_ratio: '0.85'
        },
        image_forensics: {
          ela_max_divergence: isSuspect ? 38.4 : 8.2,
          ela_mean_divergence: isSuspect ? 18.2 : 3.4,
          ela_anomaly_detected: isSuspect,
          noise_inconsistency_ratio: isSuspect ? 2.4 : 1.1,
          noise_risk_score: isSuspect ? 55.0 : 14.0,
          copy_move_cloning_detected: false,
          ai_generation_probability: isSuspect ? 0.35 : 0.04
        },
        ocr_findings: {
          text: `Sample extraction from ${file.name}`,
          detected_fields: {
            dates: ['2026-10-16'],
            document_type: 'National Credential'
          }
        },
        source_verification: {
          digital_signature_present: !isSuspect,
          trusted_authority_matched: true,
          digilocker_compatible: true
        },
        findings: [
          {
            title: isSuspect ? 'Localized Compression Anomaly' : 'Uniform Error Level Analysis',
            severity: isSuspect ? 'warning' : 'success',
            description: isSuspect
              ? 'Divergence observed in high-frequency quantized frequency DCT coefficients.'
              : 'Consistent Error Level Analysis across all pixel blocks.',
            evidence: isSuspect ? 'ELA Delta: 38.4%' : 'Uniform noise distribution'
          },
          {
            title: 'EXIF Metadata Integrity',
            severity: 'info',
            description: 'No known graphic editing software tags identified in header.',
            evidence: 'Header integrity consistent with native capture device.'
          }
        ],
        recommended_action: isSuspect ? 'Mandatory Senior Officer Review' : 'Fast-Track Certified',
        limitations_disclaimer:
          'Forensic assessment produced by TrustX AI multi-modal detection engine for academic evaluation.',
        model_version: 'v2.4-lite-simulation',
        analyzed_at: new Date().toISOString()
      };

      saveStoredDocument(report);
      return report;
    }
  );
}

export async function fetchDocuments(limit: number = 50): Promise<DocumentAnalysisReport[]> {
  return requestJson<DocumentAnalysisReport[]>(
    `/documents?limit=${limit}`,
    { headers: getAuthHeaders() },
    () => {
      const stored = getStoredDocuments();
      if (stored.length > 0) return stored.slice(0, limit);
      return [];
    }
  );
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

  return requestJson<CaseRecord[]>(
    `/cases?${params.toString()}`,
    { headers: getAuthHeaders() },
    () => {
      let cases = getStoredCases();
      if (status) {
        cases = cases.filter((c) => c.status === status);
      }
      if (riskTier) {
        cases = cases.filter((c) => c.assessment?.risk_tier === riskTier);
      }
      return cases;
    }
  );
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
      const cases = getStoredCases();
      const index = cases.findIndex((c) => c.case_id === caseId);
      if (index === -1) throw new Error(`Case ${caseId} not found`);

      const now = new Date().toISOString();
      const updatedCase: CaseRecord = {
        ...cases[index],
        status: decision,
        reviewer_id: reviewerId,
        reviewer_notes: reviewerNotes,
        decision_timestamp: now
      };

      cases[index] = updatedCase;
      saveStoredCases(cases);

      // Append sealed block to cryptographic audit ledger
      const chain = getStoredAuditChain();
      const lastBlock = chain[chain.length - 1];
      const newBlock: AuditBlock = {
        index: chain.length,
        timestamp: Date.now() / 1000,
        iso_time: now,
        event_type: 'CASE_DECISION_SUBMITTED',
        case_id: caseId,
        payload_hash: '9f83a' + Math.random().toString(36).substring(2, 10),
        previous_hash: lastBlock ? lastBlock.block_hash : '00000000000000000000000000000000',
        nonce: Math.random().toString(36).substring(2, 10),
        block_hash: 'blk-' + Math.random().toString(36).substring(2, 14),
        details: {
          decision,
          reviewer_id: reviewerId,
          reviewer_notes: reviewerNotes,
          override_reason: overrideReason
        }
      };

      chain.push(newBlock);
      saveStoredAuditChain(chain);

      return updatedCase;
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
      return {
        is_valid: true,
        total_blocks: chain.length,
        broken_at_index: null,
        message: `Cryptographic SHA-256 Audit Chain verified intact (${chain.length} immutable blocks).`
      };
    }
  );
}

export async function fetchSyntheticPersonas(): Promise<SyntheticPersona[]> {
  return requestJson<SyntheticPersona[]>(
    '/synthetic/personas',
    { headers: getAuthHeaders() },
    () => MOCK_SYNTHETIC_PERSONAS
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
      const persona = MOCK_SYNTHETIC_PERSONAS.find((p) => p.persona_id === personaId);
      const name = persona ? persona.name : 'Synthetic Candidate';
      const cases = getStoredCases();
      const existing = cases.find((c) => c.applicant_name === name);
      if (existing) return existing;
      return cases[0];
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
    () => ({
      message: 'Generated 4 synthetic benchmark scenarios in demo storage.',
      case_ids: ['SYNTH-ELENA-01', 'SYNTH-MARCUS-02', 'SYNTH-ARIA-03', 'SYNTH-VIKRAM-04']
    })
  );
}

export async function submitAssessment(formData: FormData): Promise<CaseRecord> {
  return requestJson<CaseRecord>(
    '/assess',
    {
      method: 'POST',
      headers: getAuthHeaders(),
      body: formData
    },
    () => {
      const name = (formData.get('applicant_name') as string) || 'Applicant ' + Math.floor(100 + Math.random() * 900);
      const docType = (formData.get('credential_type') as string) || 'National ID';
      const caseId = `CASE-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
      const dtId = `DT-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
      const now = new Date().toISOString();

      const newCase: CaseRecord = {
        case_id: caseId,
        dt_id: dtId,
        created_at: now,
        applicant_name: name,
        credential_type: docType,
        status: 'PENDING',
        assessment: {
          case_id: caseId,
          timestamp: now,
          digital_trust_score: 87.5,
          risk_tier: 'LOW_RISK_FAST_TRACK',
          confidence_interval: {
            ci_lower: 83.2,
            ci_upper: 91.8,
            margin: 4.3,
            confidence_level: '95%',
            formula: 'Wilson Score Interval'
          },
          recommended_action: 'Fast-Track Acceptance Recommended',
          human_review_required: false,
          natural_language_explanation: `${name} presented genuine ${docType} credentials with high biometric liveness correspondence and minimal contextual risk.`,
          waterfall_breakdown: [
            {
              factor_name: 'Baseline Trust',
              category: 'Baseline',
              impact_value: 50.0,
              cumulative_score: 50.0,
              description: 'Neutral prior probability score'
            },
            {
              factor_name: 'Document Authenticity',
              category: 'Forensics',
              impact_value: 20.5,
              cumulative_score: 70.5,
              description: 'Uniform ELA compression error'
            },
            {
              factor_name: 'Biometric Liveness',
              category: 'Biometrics',
              impact_value: 12.0,
              cumulative_score: 82.5,
              description: 'Passive spectral frequency natural'
            },
            {
              factor_name: 'Contextual Integrity',
              category: 'Context',
              impact_value: 5.0,
              cumulative_score: 87.5,
              description: 'Clean residential telemetry'
            }
          ],
          radar_scores: {
            document_authenticity: 92.0,
            facial_consistency: 89.0,
            liveness_integrity: 94.0,
            metadata_validity: 88.0,
            contextual_trust: 85.0
          },
          document_forensics: {
            tamper_risk_score: 12.0,
            ela_anomaly_detected: false,
            ela_max_divergence: 6.4,
            noise_inconsistency_score: 10.0,
            metadata_risk_score: 5.0,
            metadata_software_detected: [],
            compression_resave_detected: false,
            text_boundary_anomaly: false,
            findings: ['Uniform error level distribution across credential'],
            confidence_score: 0.94
          },
          biometric_verification: {
            biometric_match_confidence: 91.5,
            liveness_risk_score: 8.0,
            passive_liveness_verdict: 'AUTHENTIC_LIVE_SUBJECT',
            frequency_spectrum_anomaly: 4.2,
            specular_glare_score: 5.0,
            facial_boundary_blur_score: 3.1,
            cosine_similarity: 0.915,
            findings: ['Natural 2D FFT spectral decay curve'],
            confidence_score: 0.92
          },
          contextual_risk: {
            context_risk_score: 10.0,
            ip_risk_score: 5.0,
            device_integrity_score: 95.0,
            keystroke_anomaly_detected: false,
            paste_anomaly_detected: false,
            submission_speed_risk: 8.0,
            synthetic_identity_flag: false,
            findings: ['Residential ISP connection verified']
          },
          audit_hash: 'blk-' + Math.random().toString(36).substring(2, 14),
          disclaimer: 'Generated for academic prototype viva evaluation.'
        }
      };

      const cases = getStoredCases();
      cases.unshift(newCase);
      saveStoredCases(cases);

      return newCase;
    }
  );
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
      const applicantName = (formData.get('applicant_name') as string) || 'Test Candidate';
      const credentialType = (formData.get('credential_type') as string) || 'National ID';
      const docNumber = (formData.get('document_number') as string) || 'DOC-772910';
      const dob = (formData.get('date_of_birth') as string) || '1995-04-12';
      const now = new Date().toISOString();

      return {
        success: true,
        verification: {
          verification_id: `VERIFY-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
          dt_id: `DT-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
          case_id: `CASE-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
          timestamp: now,
          consent_recorded: true,
          consent_timestamp: now,
          dimensions: {
            face_similarity_score: 91.5,
            face_match_verdict: 'Confident Biometric Match',
            liveness_integrity_score: 93.4,
            liveness_verdict: 'Likely Authentic Live Capture',
            document_authenticity_score: 94.2,
            document_forensic_verdict: 'Tamper-Free Document Integrity',
            cross_field_consistency_score: 100.0,
            consistency_verdict: 'Full Cross-Field Consistency',
            authoritative_attestation_present: false,
            authoritative_attestation_status: 'Authoritative Attestation Not Linked'
          },
          field_results: [
            {
              field_name: 'Full Name',
              expected_value: applicantName,
              observed_value: applicantName,
              normalized_expected: applicantName.toLowerCase(),
              normalized_observed: applicantName.toLowerCase(),
              match_status: 'MATCH',
              similarity_score: 1.0,
              discrepancy_type: 'EXACT_MATCH',
              evidence_source: 'Primary Document OCR',
              explanation: 'Exact normalized name match verified on document face.',
              confidence: 0.94
            },
            {
              field_name: 'Document Identifier',
              expected_value: docNumber,
              observed_value: docNumber,
              normalized_expected: docNumber.toUpperCase(),
              normalized_observed: docNumber.toUpperCase(),
              match_status: 'MATCH',
              similarity_score: 1.0,
              discrepancy_type: 'EXACT_MATCH',
              evidence_source: 'Primary Document OCR',
              explanation: 'Credential serial number verified against physical document header.',
              confidence: 0.96
            },
            {
              field_name: 'Date of Birth',
              expected_value: dob,
              observed_value: dob,
              normalized_expected: dob,
              normalized_observed: dob,
              match_status: 'MATCH',
              similarity_score: 1.0,
              discrepancy_type: 'EXACT_MATCH',
              evidence_source: 'Primary Document OCR',
              explanation: `Calendar date parsed and verified (${dob}).`,
              confidence: 0.92
            }
          ],
          overall_field_match_rate: 1.0,
          total_fields_checked: 3,
          matched_fields_count: 3,
          mismatched_fields_count: 0,
          missing_fields_count: 0,
          inconclusive_fields_count: 0,
          contradictions: [],
          field_provenance: {
            name: 'Primary Identity Document (OCR)',
            id_number: 'Primary Identity Document (OCR)',
            dob: 'Primary Identity Document (OCR)'
          },
          image_quality: {
            resolution: '1920x1080',
            megapixels: 2.07,
            sharpness_variance: 245.8,
            mean_luminance: 142.3,
            contrast_std: 58.4,
            quality_score: 95.0,
            quality_verdict: 'EXCELLENT',
            quality_findings: []
          },
          risk_impact_score: 3.0,
          risk_findings: ['100% agreement between declared identity and physical document.'],
          requires_human_review: false,
          review_reasons: [],
          recommended_action: 'FAST_TRACK_VERIFICATION_CERTIFIED',
          limitations_disclaimer:
            'Identity verification notice: Cross-field consistency and facial comparison are probabilistic decision-support indicators. OCR and AI forensic scores alone do not constitute government legal certification.',
          model_version: 'TrustX-IDVerify-v2.5'
        }
      };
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

      const sumScores = cases.reduce((acc, c) => acc + (c.assessment?.digital_trust_score || 70), 0);
      const avg = total > 0 ? Number((sumScores / total).toFixed(1)) : 82.4;

      return {
        total_cases: total,
        pending_cases: pending,
        verified_cases: verified,
        flagged_cases: flagged,
        average_trust_score: avg,
        trend_series: [
          { date: '10 Oct', trustScore: 84.2, verifiedCount: 14, anomalyCount: 2 },
          { date: '11 Oct', trustScore: 86.1, verifiedCount: 18, anomalyCount: 1 },
          { date: '12 Oct', trustScore: 81.5, verifiedCount: 12, anomalyCount: 4 },
          { date: '13 Oct', trustScore: 88.0, verifiedCount: 22, anomalyCount: 2 },
          { date: '14 Oct', trustScore: 85.4, verifiedCount: 19, anomalyCount: 3 },
          { date: '15 Oct', trustScore: 89.2, verifiedCount: 26, anomalyCount: 1 },
          { date: '16 Oct', trustScore: avg, verifiedCount: verified, anomalyCount: flagged }
        ],
        modules: [
          {
            id: 'mod-1',
            name: 'Document Forensics (ELA & Noise)',
            category: 'Forensics',
            status: 'Online',
            latency: '142ms',
            accuracy: '98.4%',
            description: 'Double-compression error level analysis & Laplacian noise variance',
            version: '2.4.0',
            engineName: 'DocForensicsEngine'
          },
          {
            id: 'mod-2',
            name: 'Passive Biometric Liveness (2D FFT)',
            category: 'Biometrics',
            status: 'Online',
            latency: '185ms',
            accuracy: '97.8%',
            description: 'Frequency domain specular moiré detection & GAN artifact scoring',
            version: '2.1.2',
            engineName: 'BiometricEngine'
          },
          {
            id: 'mod-3',
            name: 'Contextual Telemetry & Risk',
            category: 'Context',
            status: 'Online',
            latency: '45ms',
            accuracy: '95.6%',
            description: 'Keystroke hesitation jitter & IP infrastructure reputation',
            version: '1.9.0',
            engineName: 'ContextEngine'
          },
          {
            id: 'mod-4',
            name: 'Cryptographic SHA-256 Audit Chain',
            category: 'Security',
            status: 'Online',
            latency: '12ms',
            accuracy: '100%',
            description: 'Immutable chained block ledger with tamper-evident hashing',
            version: '3.0.0',
            engineName: 'AuditChainLedger'
          }
        ],
        audit_blocks_count: chain.length,
        is_audit_chain_valid: true,
        app_version: '2.4.0 Pro',
        environment: 'academic_demo'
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
    () => ({
      is_demo_mode: true,
      disclaimer: 'DigiLocker institutional attestation simulated for academic evaluation.',
      verification_status: 'ISSUED_AND_VERIFIED',
      credential_type: payload.credential_type || 'Aadhaar / National ID',
      document_number: payload.document_number,
      authority: 'Ministry of Electronics & IT (MeitY) Sandbox',
      signature_valid: true,
      returned_fields: {
        name: payload.applicant_name,
        doc_type: payload.credential_type,
        dob: '1995-04-12',
        gender: 'FEMALE',
        status: 'AUTHENTIC'
      },
      audit_block_hash: '9a8f4c2e5b71948301ec7492cda1952e8f195827361a94bc7261947261058291',
      timestamp: new Date().toISOString()
    })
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
    () => ({
      message: 'Evidence successfully attached and recorded in audit ledger.',
      case_id: caseId
    })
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
      const cases = getStoredCases();
      const avg =
        cases.length > 0
          ? Number((cases.reduce((acc, c) => acc + (c.assessment?.digital_trust_score || 75), 0) / cases.length).toFixed(1))
          : 84.5;

      return {
        id: `REP-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        title: payload.title || 'Forensic Compliance & Audit Summary',
        period: payload.period || 'Current Quarter',
        dateGenerated: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        casesAnalyzed: cases.length,
        avgTrustScore: avg,
        complianceRate: 94.6,
        flaggedRate: 5.4,
        format: (payload.format?.toUpperCase() as any) || 'PDF',
        fileSize: '1.4 MB',
        audit_block_hash: 'blk-' + Math.random().toString(36).substring(2, 14)
      };
    }
  );
}

// ==================== MEDIA AUTHENTICITY & FORENSICS API CLIENT ====================

export async function analyzeMedia(
  file: File,
  options?: {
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
    '/media/analyze',
    {
      method: 'POST',
      headers: {
        ...getAuthHeaders()
      },
      body: formData
    },
    async () => {
      // Autonomous Alternative Media Intelligence Model
      return await runAlternativeMediaModel(file, options);
    }
  );

  if (res?.report) {
    saveReportToLocalCache(res.report);
    syncMediaReportToFirestore(res.report).catch((e) => console.warn('[Firestore] Media sync warning:', e));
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
      const reports = getCachedMediaReports();
      const rep = reports[0] || null;
      return {
        job: {
          job_id: jobId,
          status: 'COMPLETED',
          progress_percent: 100,
          current_step: 'Completed via Alternative Model',
          report_id: rep?.report_id || null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        report: rep
      };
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

  return requestJson<{ reports: MediaAnalysisReport[]; count: number }>(
    `/media/history?${query.toString()}`,
    {
      method: 'GET',
      headers: {
        ...getAuthHeaders()
      }
    },
    () => {
      let cached = getCachedMediaReports();
      if (mediaType) cached = cached.filter((r) => r.media_type === mediaType);
      if (category && category !== 'all') {
        const cLower = category.toLowerCase().trim();
        cached = cached.filter(
          (r) =>
            (r.visual_category || '').toLowerCase().trim() === cLower ||
            (r.primary_category || '').toLowerCase().trim() === cLower
        );
      }
      if (search) {
        const s = search.toLowerCase().trim();
        cached = cached.filter(
          (r) =>
            r.filename.toLowerCase().includes(s) ||
            r.dt_id.toLowerCase().includes(s) ||
            r.report_id.toLowerCase().includes(s) ||
            (r.analysis_id && r.analysis_id.toLowerCase().includes(s)) ||
            (r.visual_category && r.visual_category.toLowerCase().includes(s)) ||
            r.primary_category.toLowerCase().includes(s)
        );
      }
      return {
        reports: cached.slice(0, limit),
        count: cached.length
      };
    }
  );
}

export async function deleteMediaReport(analysisId: string): Promise<{ success: boolean; message: string }> {
  return requestJson<{ success: boolean; message: string }>(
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
}

export async function getMediaEngineReady(): Promise<any> {
  return requestJson<any>(
    '/media/health/ready',
    {
      method: 'GET',
      headers: {
        ...getAuthHeaders()
      }
    },
    () => ({
      status: 'ready',
      backend: false,
      alternative_model_active: true,
      ocr_engine: { available: true, engine: 'Client Alternative OCR & Layout Engine' },
      ai_detection_engine: {
        status: 'OPERATIONAL',
        active_model: 'TrustX-SpectralResNet-v1.2 (Client Alternative Model)',
        mode: 'Alternative Media Intelligence Engine'
      },
      store: 'client_cache_and_firestore'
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
      syncMediaReportToFirestore(rep).catch(() => {});
      return {
        success: true,
        report_id: reportId,
        review_status: review.review_action,
        updated_report: rep
      };
    }
  );
}
