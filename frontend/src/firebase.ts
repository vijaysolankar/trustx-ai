/**
 * TrustX AI - Firebase App Check, Cloud Firestore, Realtime Database,
 * Firebase Storage & Authentication Client
 * Configured for Firebase Project: trustx-ai (Project Number: 929833330216)
 */

import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  getToken,
  AppCheck
} from 'firebase/app-check';
import {
  getFirestore,
  Firestore,
  collection,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  query,
  where,
  limit,
  onSnapshot,
  serverTimestamp,
  getCountFromServer,
  Unsubscribe
} from 'firebase/firestore';
import {
  getDatabase,
  Database,
  DataSnapshot,
  ref as rtdbRef,
  set as rtdbSet,
  update as rtdbUpdate,
  push as rtdbPush,
  get as rtdbGet,
  remove as rtdbRemove,
  onValue,
  off as rtdbOff,
  serverTimestamp as rtdbServerTimestamp
} from 'firebase/database';
import {
  getStorage,
  FirebaseStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from 'firebase/storage';
import {
  getAuth,
  Auth,
  User as FirebaseUser,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut as firebaseSignOut,
  updateProfile,
  fetchSignInMethodsForEmail,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithCredential,
  linkWithPopup
} from 'firebase/auth';
import { Capacitor } from '@capacitor/core';

export const RTDB_DATABASE_URL =
  import.meta.env?.VITE_FIREBASE_DATABASE_URL ||
  'https://trustx-ai-default-rtdb.asia-southeast1.firebasedatabase.app/';

// Public Firebase Web SDK Configuration for trustx-ai
export const firebaseConfig = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || "AIzaSyAAce5PpXFrCKC5SEkLasQZzMkNiV4Ztvc",
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || "trustx-ai.firebaseapp.com",
  databaseURL: RTDB_DATABASE_URL,
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || "trustx-ai",
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || "trustx-ai.firebasestorage.app",
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || "929833330216",
  appId: import.meta.env?.VITE_FIREBASE_APP_ID || "1:929833330216:web:05c192c945beb05ecef71d"
};

export const RECAPTCHA_ENTERPRISE_SITE_KEY =
  import.meta.env?.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY || "6LeTzj4uAAAAAOaU8YTOIDRuX4or-BD32EcNLBsa";

// Initialize Firebase safely (prevents duplicate instance initialization during HMR)
export const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function isRealBrowserRuntime(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (typeof indexedDB === 'undefined') return false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (ua.includes('HappyDOM') || ua.includes('jsdom')) return false;
  if (typeof import.meta !== 'undefined' && (import.meta as any).env?.MODE === 'test') return false;
  return true;
}

// Initialize Firebase App Check (ReCaptchaEnterpriseProvider)
let appCheckInstance: AppCheck | null = null;
let appCheckInitError: string | null = null;
let lastAppCheckTokenError: string | null = null;

if (isRealBrowserRuntime()) {
  try {
    const envDebugToken = import.meta.env?.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN;
    if (envDebugToken) {
      (self as any).FIREBASE_APPCHECK_DEBUG_TOKEN =
        envDebugToken === 'true' ? true : envDebugToken;
    }

    appCheckInstance = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_ENTERPRISE_SITE_KEY),
      isTokenAutoRefreshEnabled: true
    });
  } catch (err: any) {
    appCheckInitError = err?.message || String(err);
    console.warn('[TrustX App Check] Initialization warning:', appCheckInitError);
  }
}

export const appCheck: AppCheck | null = appCheckInstance;

// Initialize Cloud Firestore
export const db: Firestore = getFirestore(app);

// Initialize Firebase Realtime Database explicitly with supplied asia-southeast1 RTDB URL
let rtdbInstance: Database | null = null;
try {
  rtdbInstance = getDatabase(app, RTDB_DATABASE_URL);
} catch (err: any) {
  console.warn('[TrustX RTDB] Initialization warning:', err?.message || err);
}
export const rtdb: Database | null = rtdbInstance;

// Firebase Storage requires Blaze billing on newer projects; disabled by default in zero-billing mode
export const FIREBASE_STORAGE_ENABLED =
  import.meta.env?.VITE_FIREBASE_STORAGE_ENABLED === 'true';

// Initialize Firebase Storage only when explicitly enabled on a provisioned bucket
let storageInstance: FirebaseStorage | null = null;
if (FIREBASE_STORAGE_ENABLED) {
  try {
    storageInstance = getStorage(app);
  } catch (err: any) {
    console.warn('[TrustX Storage] Initialization warning:', err?.message || err);
  }
}
export const firebaseStorage: FirebaseStorage | null = storageInstance;

// Initialize Firebase Authentication (guarded for test environments)
let authInstance: Auth | null = null;
let authPersistencePromise: Promise<void> = Promise.resolve();
try {
  authInstance = getAuth(app);
  if (isRealBrowserRuntime() && authInstance) {
    authPersistencePromise = setPersistence(authInstance, browserLocalPersistence).catch((err: any) => {
      console.warn('[TrustX Firebase Auth] Default persistence notice:', err?.message || err);
    });
  }
} catch (err: any) {
  console.warn('[TrustX Firebase Auth] Initialization warning:', err?.message || err);
}
export const firebaseAuth: Auth | null = authInstance;

export async function setAuthSessionPersistence(rememberMe: boolean = true): Promise<void> {
  if (!authInstance || !isRealBrowserRuntime()) return;
  const target = rememberMe ? browserLocalPersistence : browserSessionPersistence;
  try {
    await Promise.race([
      setPersistence(authInstance, target),
      new Promise<void>((resolve) => setTimeout(resolve, 2000))
    ]);
  } catch (err: any) {
    console.warn('[TrustX Firebase Auth] Persistence update warning:', err?.message || err);
  }
}

export async function waitForAuthInit(timeoutMs: number = 3500): Promise<FirebaseUser | null> {
  if (!authInstance) return null;
  if (!isRealBrowserRuntime()) return authInstance.currentUser;
  try {
    await Promise.race([
      (async () => {
        await authPersistencePromise;
        if (typeof authInstance!.authStateReady === 'function') {
          await authInstance!.authStateReady();
        }
      })(),
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs))
    ]);
  } catch (err: any) {
    console.warn('[TrustX Firebase Auth] authStateReady notice:', err?.message || err);
  }
  return authInstance.currentUser;
}

export function getActiveUid(): string | null {
  return authInstance?.currentUser?.uid || null;
}

// ==================== APP CHECK TOKEN & STATUS ====================

export interface AppCheckTokenInspection {
  ok: boolean;
  provider: string;
  siteKeyMasked: string;
  token?: string;
  tokenPreview?: string;
  appId?: string;
  expiresAt?: string;
  error?: string;
}

function maskSiteKey(key: string): string {
  if (!key || key.length < 12) return key;
  return `${key.slice(0, 10)}...${key.slice(-6)}`;
}

function decodeJwtPayloadUnsafe(jwtStr: string): Record<string, any> | null {
  try {
    const parts = jwtStr.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

export async function getAppCheckTokenSafe(forceRefresh: boolean = false): Promise<AppCheckTokenInspection> {
  const siteKeyMasked = maskSiteKey(RECAPTCHA_ENTERPRISE_SITE_KEY);
  if (!appCheckInstance) {
    const reason = appCheckInitError || 'App Check is not initialized in this runtime environment.';
    return {
      ok: false,
      provider: 'ReCaptchaEnterpriseProvider',
      siteKeyMasked,
      error: reason
    };
  }

  try {
    const result = await Promise.race([
      getToken(appCheckInstance, forceRefresh),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('App Check token request timed out.')), 5000)
      )
    ]);
    if (!result?.token) {
      lastAppCheckTokenError = 'Firebase App Check returned an empty token.';
      return {
        ok: false,
        provider: 'ReCaptchaEnterpriseProvider',
        siteKeyMasked,
        error: lastAppCheckTokenError
      };
    }

    lastAppCheckTokenError = null;
    const claims = decodeJwtPayloadUnsafe(result.token);
    const expiresAt = claims?.exp ? new Date(claims.exp * 1000).toISOString() : undefined;

    return {
      ok: true,
      provider: 'ReCaptchaEnterpriseProvider',
      siteKeyMasked,
      token: result.token,
      tokenPreview: `${result.token.slice(0, 18)}...${result.token.slice(-10)}`,
      appId: claims?.sub,
      expiresAt
    };
  } catch (err: any) {
    lastAppCheckTokenError = err?.message || 'Failed to obtain App Check token.';
    return {
      ok: false,
      provider: 'ReCaptchaEnterpriseProvider',
      siteKeyMasked,
      error: lastAppCheckTokenError || undefined
    };
  }
}

export function getAppCheckStatus() {
  return {
    initialized: Boolean(appCheckInstance),
    provider: 'ReCaptchaEnterpriseProvider',
    siteKeyMasked: maskSiteKey(RECAPTCHA_ENTERPRISE_SITE_KEY),
    projectId: firebaseConfig.projectId,
    initError: appCheckInitError,
    lastTokenError: lastAppCheckTokenError
  };
}

// ==================== CLOUD FIRESTORE OPERATIONS (USER-SCOPED) ====================

export async function fetchUserProfileFromFirestore(uid: string): Promise<{
  profile: Record<string, any> | null;
  missing: boolean;
  error?: string;
}> {
  if (!uid) return { profile: null, missing: true, error: 'Missing user UID.' };
  try {
    const snap = await Promise.race([
      getDoc(doc(db, 'users', uid)),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Timed out fetching user profile from Firestore.')), 6000)
      )
    ]);
    if (!snap.exists()) {
      return { profile: null, missing: true };
    }
    return { profile: snap.data(), missing: false };
  } catch (err: any) {
    return {
      profile: null,
      missing: false,
      error: err?.message || 'Failed to retrieve user profile from Firestore.'
    };
  }
}

export async function ensureUserProfileDocument(
  fbUser: { uid: string; email?: string | null; displayName?: string | null },
  fallback?: { full_name?: string; role?: string; badge_id?: string; department?: string; tid?: string | null }
): Promise<{ profile: Record<string, any> | null; error?: string }> {
  const existing = await fetchUserProfileFromFirestore(fbUser.uid);
  if (existing.profile) {
    return { profile: existing.profile };
  }
  if (existing.error && !existing.missing) {
    return { profile: null, error: existing.error };
  }
  const email = fbUser.email || '';
  if (!email) {
    return { profile: null, error: 'User email unavailable for profile initialization.' };
  }
  const derivedName =
    fallback?.full_name ||
    fbUser.displayName ||
    email.split('@')[0].replace(/[-_.]+/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()) ||
    'TrustX User';
  const resolvedRole = fallback?.role || 'Applicant';
  const isApp = resolvedRole.toLowerCase() === 'applicant';

  const syncRes = await syncUserProfileToFirestore({
    id: fbUser.uid,
    email,
    full_name: derivedName,
    role: resolvedRole,
    badge_id: fallback?.badge_id || (isApp ? `APP-${fbUser.uid.slice(0, 6).toUpperCase()}` : `TX-${fbUser.uid.slice(0, 6).toUpperCase()}`),
    department: fallback?.department || (isApp ? 'Applicant Self-Service Portal' : 'Digital Trust Forensic Unit'),
    tid: fallback?.tid || null,
    isUpdate: false
  });
  if (!syncRes.success) {
    return { profile: null, error: syncRes.error };
  }
  return {
    profile: {
      id: fbUser.uid,
      uid: fbUser.uid,
      owner_uid: fbUser.uid,
      email,
      full_name: derivedName,
      role: resolvedRole,
      badge_id: fallback?.badge_id || (isApp ? `APP-${fbUser.uid.slice(0, 6).toUpperCase()}` : `TX-${fbUser.uid.slice(0, 6).toUpperCase()}`),
      department: fallback?.department || (isApp ? 'Applicant Self-Service Portal' : 'Digital Trust Forensic Unit'),
      tid: fallback?.tid || null
    }
  };
}

export async function syncUserProfileToFirestore(userData: {
  id?: string;
  email?: string;
  full_name?: string;
  role?: string;
  badge_id?: string;
  department?: string;
  tid?: string | null;
  isUpdate?: boolean;
}) {
  const uid = authInstance?.currentUser?.uid || userData.id;
  if (!uid || !userData.email) {
    return { success: false, error: 'Authenticated user UID and email are required.' };
  }
  try {
    const userRef = doc(db, 'users', uid);
    const resolvedRole = String(userData.role || 'Applicant').slice(0, 64);
    const isApp = resolvedRole.toLowerCase() === 'applicant';
    const payload: Record<string, any> = {
      email: String(userData.email).slice(0, 200),
      full_name: String(userData.full_name || 'TrustX User').slice(0, 120),
      badge_id: String(userData.badge_id || (isApp ? `APP-${uid.slice(0, 6).toUpperCase()}` : `TX-${uid.slice(0, 6).toUpperCase()}`)).slice(0, 40),
      department: String(userData.department || (isApp ? 'Applicant Self-Service Portal' : 'Digital Trust Forensic Unit')).slice(0, 120),
      updatedAt: serverTimestamp()
    };
    if (userData.tid) {
      payload.tid = String(userData.tid).slice(0, 64);
    }
    if (!userData.isUpdate) {
      payload.id = uid;
      payload.uid = uid;
      payload.owner_uid = uid;
      payload.role = resolvedRole;
    }
    await setDoc(userRef, payload, { merge: true });
    return { success: true, id: uid };
  } catch (error: any) {
    console.warn('[TrustX Firebase] User sync error:', error.message);
    return { success: false, error: error.message };
  }
}

export async function syncUserPreferencesToFirestore(
  uid: string,
  prefs: { theme?: string; ocr_language?: string; notifications_enabled?: boolean }
) {
  if (!uid) return { success: false, error: 'Missing user UID.' };
  try {
    const prefRef = doc(db, 'user_preferences', uid);
    await setDoc(
      prefRef,
      {
        owner_uid: uid,
        ...prefs,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function syncCaseToFirestore(caseRecord: any, ownerUid?: string) {
  if (!caseRecord || !caseRecord.case_id) {
    return { success: false, error: 'Missing case_id' };
  }
  const uid = ownerUid || getActiveUid();
  if (!uid) {
    return { success: false, error: 'Authentication required to sync case to Firestore.' };
  }
  try {
    const caseDocRef = doc(db, 'cases', caseRecord.case_id);
    await setDoc(
      caseDocRef,
      {
        ...caseRecord,
        owner_uid: uid,
        cloudSyncedAt: serverTimestamp()
      },
      { merge: true }
    );
    return { success: true, case_id: caseRecord.case_id };
  } catch (error: any) {
    console.warn('[TrustX Firebase] Case sync error:', error.message);
    return { success: false, error: error.message };
  }
}

export async function syncDocumentReportToFirestore(docReport: any, ownerUid?: string) {
  if (!docReport || !docReport.document_id) {
    return { success: false, error: 'Missing document_id' };
  }
  const uid = ownerUid || getActiveUid();
  if (!uid) {
    return { success: false, error: 'Authentication required to sync document report.' };
  }
  try {
    const docRef = doc(db, 'documents', docReport.document_id);
    const allowedKeys = [
      'document_id', 'dt_id', 'case_id', 'filename', 'file_type', 'file_size_bytes',
      'category', 'authenticity_score', 'tamper_risk_score', 'ai_generation_probability',
      'is_ai_generated_suspect', 'is_tampered_suspect', 'structure_findings',
      'image_forensics', 'ocr_findings', 'document_understanding', 'source_verification',
      'findings', 'recommended_action', 'limitations_disclaimer', 'model_version',
      'analyzed_at', 'created_at'
    ];
    const sanitized: Record<string, any> = {
      owner_uid: uid,
      analyzed_at: docReport.analyzed_at || new Date().toISOString(),
      cloudSyncedAt: serverTimestamp()
    };
    for (const key of allowedKeys) {
      if (docReport[key] !== undefined) {
        sanitized[key] = docReport[key];
      }
    }
    if (typeof docReport.preview_image_base64 === 'string' && docReport.preview_image_base64.length <= 480000) {
      sanitized.preview_image_base64 = docReport.preview_image_base64;
    }
    await setDoc(docRef, sanitized, { merge: true });
    return { success: true, document_id: docReport.document_id };
  } catch (error: any) {
    console.warn('[TrustX Firebase] Document sync error:', error.message);
    return { success: false, error: error.message };
  }
}

export async function deleteDocumentFromFirestore(documentId: string) {
  if (!documentId) return { success: false, error: 'Missing documentId' };
  try {
    await deleteDoc(doc(db, 'documents', documentId));
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function logAuditToFirestore(auditBlock: any, ownerUid?: string) {
  const uid = ownerUid || getActiveUid();
  if (!uid) return { success: false, error: 'Authentication required to write audit log.' };
  try {
    const blockId = `block_${uid.slice(0, 8)}_${String(auditBlock.index ?? Date.now())}`;
    const auditDocRef = doc(db, 'audit_ledger', blockId);
    const allowedAuditKeys = [
      'index', 'timestamp', 'iso_time', 'created_at', 'event_type', 'case_id',
      'payload_hash', 'previous_hash', 'nonce', 'block_hash', 'details',
      'decision', 'reviewer_id', 'reviewer_notes', 'override_reason'
    ];
    const sanitizedAudit: Record<string, any> = {
      owner_uid: uid,
      event_type: String(auditBlock.event_type || 'AUDIT_EVENT').slice(0, 128),
      case_id: String(auditBlock.case_id || 'SYSTEM').slice(0, 128),
      block_hash: String(
        auditBlock.block_hash && String(auditBlock.block_hash).length >= 16
          ? auditBlock.block_hash
          : `sha256-${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 14)}`
      ).slice(0, 128),
      cloudSyncedAt: serverTimestamp()
    };
    for (const key of allowedAuditKeys) {
      if (auditBlock[key] !== undefined && sanitizedAudit[key] === undefined) {
        sanitizedAudit[key] = auditBlock[key];
      }
    }
    await setDoc(auditDocRef, sanitizedAudit);
    return { success: true, id: auditDocRef.id };
  } catch (error: any) {
    console.warn('[TrustX Firebase] Audit sync error:', error.message);
    return { success: false, error: error.message };
  }
}

export async function syncMediaReportToFirestore(report: any, ownerUid?: string) {
  if (!report || !report.report_id) return { success: false, error: 'Missing report_id' };
  const uid = ownerUid || getActiveUid();
  if (!uid) return { success: false, error: 'Authentication required to sync media report.' };
  try {
    const reportRef = doc(db, 'media_reports', report.report_id);
    const allowedMediaFields = [
      'report_id', 'dt_id', 'analysis_id', 'filename', 'media_type', 'file_format',
      'file_size_bytes', 'primary_category', 'multi_category_flags', 'visual_category',
      'visual_category_confidence', 'trust_score', 'risk_tier', 'defensible_status',
      'ai_detection', 'manipulation_detection', 'provenance', 'ocr_result',
      'forensic_dimensions', 'video_forensics', 'identity_crosscheck',
      'summary_findings', 'recommended_next_steps', 'limitations_disclaimer',
      'created_at', 'review_status', 'review_notes', 'reviewed_by', 'reviewed_at',
      'audit_block_index', 'audit_block_hash', 'updated_at'
    ];
    const sanitized: Record<string, any> = {
      owner_uid: uid,
      report_id: String(report.report_id),
      created_at: report.created_at || new Date().toISOString(),
      cloudSyncedAt: serverTimestamp()
    };
    for (const key of allowedMediaFields) {
      if (report[key] !== undefined && report[key] !== null) {
        sanitized[key] = report[key];
      }
    }

    // Store Gemini insights inside allowed ai_detection.calibration_info map while avoiding disallowed top-level keys
    if (report.gemini_analysis && sanitized.ai_detection && typeof sanitized.ai_detection === 'object') {
      sanitized.ai_detection = {
        ...sanitized.ai_detection,
        calibration_info: {
          ...(sanitized.ai_detection.calibration_info || {}),
          gemini_analysis: report.gemini_analysis
        }
      };
    }

    // Minimize sensitive raw OCR text & drop large base64 page preview payloads before permanent Firestore write
    if (sanitized.ocr_result && typeof sanitized.ocr_result === 'object') {
      const df = { ...(sanitized.ocr_result.detected_fields || {}) };
      delete df._page_previews;
      sanitized.ocr_result = {
        ...sanitized.ocr_result,
        extracted_text: '',
        detected_fields: df,
        privacy_redacted_storage: true
      };
    }
    if (sanitized.manipulation_detection?.ela_heatmap_base64 && String(sanitized.manipulation_detection.ela_heatmap_base64).length > 350000) {
      sanitized.manipulation_detection = {
        ...sanitized.manipulation_detection,
        ela_heatmap_base64: null
      };
    }

    await setDoc(reportRef, sanitized, { merge: true });
    return { success: true, id: report.report_id };
  } catch (error: any) {
    console.warn('[TrustX Firebase] Media report sync error:', error.message);
    return { success: false, error: error.message };
  }
}

export async function deleteMediaReportFromFirestore(reportId: string) {
  if (!reportId) return { success: false, error: 'Missing reportId' };
  try {
    await deleteDoc(doc(db, 'media_reports', reportId));
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function bulkSyncCasesToFirestore(
  cases: any[]
): Promise<{ synced: number; failed: number; lastError?: string }> {
  let synced = 0;
  let failed = 0;
  let lastError: string | undefined;
  for (const c of cases) {
    const res = await syncCaseToFirestore(c);
    if (res.success) synced++;
    else {
      failed++;
      lastError = res.error;
    }
  }
  return { synced, failed, lastError };
}

export async function bulkSyncAuditChainToFirestore(
  chain: any[]
): Promise<{ synced: number; failed: number; lastError?: string }> {
  let synced = 0;
  let failed = 0;
  let lastError: string | undefined;
  for (const block of chain) {
    const res = await logAuditToFirestore(block);
    if (res.success) synced++;
    else {
      failed++;
      lastError = res.error;
    }
  }
  return { synced, failed, lastError };
}

export async function testFirestorePing(): Promise<{ success: boolean; latencyMs: number; error?: string }> {
  const start = performance.now();
  const uid = getActiveUid();
  if (!uid) {
    return { success: false, latencyMs: 0, error: 'Sign in required to run authenticated Firestore check.' };
  }
  try {
    const pingRef = doc(db, 'user_preferences', uid);
    await setDoc(
      pingRef,
      {
        owner_uid: uid,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
    const latencyMs = Math.round(performance.now() - start);
    return { success: true, latencyMs };
  } catch (err: any) {
    const latencyMs = Math.round(performance.now() - start);
    return { success: false, latencyMs, error: err?.message || 'Firestore request failed' };
  }
}

export async function getFirestoreStats(uidOverride?: string): Promise<{
  connected: boolean;
  casesCount: number;
  auditCount: number;
  reportsCount: number;
  usersCount: number;
  error?: string;
}> {
  const uid = uidOverride || getActiveUid();
  if (!uid) {
    return {
      connected: false,
      casesCount: 0,
      auditCount: 0,
      reportsCount: 0,
      usersCount: 0,
      error: 'Authenticated user required to query private Firestore stats.'
    };
  }
  try {
    const [casesSnap, auditSnap, reportsSnap] = await Promise.all([
      getCountFromServer(query(collection(db, 'cases'), where('owner_uid', '==', uid))),
      getCountFromServer(query(collection(db, 'audit_ledger'), where('owner_uid', '==', uid))),
      getCountFromServer(query(collection(db, 'media_reports'), where('owner_uid', '==', uid)))
    ]);

    return {
      connected: true,
      casesCount: casesSnap.data().count,
      auditCount: auditSnap.data().count,
      reportsCount: reportsSnap.data().count,
      usersCount: 1
    };
  } catch (err: any) {
    return {
      connected: false,
      casesCount: 0,
      auditCount: 0,
      reportsCount: 0,
      usersCount: 0,
      error: err?.message || 'Failed to read Firestore counts'
    };
  }
}

// ==================== REAL-TIME FIRESTORE LISTENERS (onSnapshot) ====================

export function subscribeToUserProfile(
  uid: string,
  onData: (profile: Record<string, any> | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!uid) return () => {};
  const userDoc = doc(db, 'users', uid);
  return onSnapshot(
    userDoc,
    (snap) => {
      onData(snap.exists() ? snap.data() : null);
    },
    (err) => {
      console.warn('[TrustX Firestore] Profile listener error:', err.message);
      if (onError) onError(err);
    }
  );
}

export function subscribeToUserCases(
  uid: string,
  onData: (cases: any[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!uid) return () => {};
  const q = query(collection(db, 'cases'), where('owner_uid', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: Record<string, any>[] = snap.docs.map((d) => d.data());
      items.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      onData(items);
    },
    (err) => {
      console.warn('[TrustX Firestore] Cases listener error:', err.message);
      if (onError) onError(err);
    }
  );
}

export function subscribeToUserDocuments(
  uid: string,
  onData: (docs: any[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!uid) return () => {};
  const q = query(collection(db, 'documents'), where('owner_uid', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data());
      items.sort((a, b) => String(b.analyzed_at || '').localeCompare(String(a.analyzed_at || '')));
      onData(items);
    },
    (err) => {
      console.warn('[TrustX Firestore] Documents listener error:', err.message);
      if (onError) onError(err);
    }
  );
}

export function subscribeToUserMediaReports(
  uid: string,
  onData: (reports: any[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!uid) return () => {};
  const q = query(collection(db, 'media_reports'), where('owner_uid', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: Record<string, any>[] = snap.docs.map((d) => {
        const data: Record<string, any> = d.data();
        return {
          ...data,
          gemini_analysis:
            data.gemini_analysis ||
            data.ai_detection?.calibration_info?.gemini_analysis ||
            data.ocr_result?.detected_fields?._gemini_analysis ||
            data.video_forensics?.gemini_analysis ||
            null
        };
      });
      items.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      onData(items);
    },
    (err) => {
      console.warn('[TrustX Firestore] Media reports listener error:', err.message);
      if (onError) onError(err);
    }
  );
}

export function subscribeToUserPreferences(
  uid: string,
  onData: (prefs: Record<string, any> | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!uid) return () => {};
  return onSnapshot(
    doc(db, 'user_preferences', uid),
    (snap) => onData(snap.exists() ? snap.data() : null),
    (err) => {
      if (onError) onError(err);
    }
  );
}

// ==================== REALTIME DATABASE (onValue + STATUS SYNC) ====================

export interface RealtimeProcessingItem {
  jobId: string;
  filename?: string;
  stage?: string;
  status: string;
  progress_percent?: number;
  media_type?: string;
  uploadId?: string;
  report_id?: string | null;
  error_message?: string | null;
  updatedAt?: number | string;
}

export interface RtdbUploadRecord {
  uploadId: string;
  filename: string;
  file_size_bytes?: number;
  media_type?: string;
  status: string;
  progress_percent?: number;
  jobId?: string;
  report_id?: string | null;
  storagePath?: string;
  createdAt?: number | string;
  updatedAt?: number | string;
}

export interface RtdbNotificationRecord {
  notificationId: string;
  type: 'success' | 'error' | 'warning' | 'info' | string;
  title: string;
  message: string;
  read?: boolean;
  report_id?: string | null;
  createdAt?: number | string;
}

function subscribeRtdbNode<T>(
  path: string,
  mapSnap: (snap: DataSnapshot) => T,
  onData: (data: T) => void,
  onError?: (err: Error) => void
): () => void {
  if (!rtdbInstance) return () => {};
  const targetRef = rtdbRef(rtdbInstance, path);
  const valueHandler = (snap: DataSnapshot) => {
    try {
      onData(mapSnap(snap));
    } catch (err: any) {
      console.warn(`[TrustX RTDB] Snapshot parse warning (${path}):`, err?.message || err);
    }
  };
  const unsubscribe = onValue(targetRef, valueHandler, (err) => {
    console.warn(`[TrustX RTDB] Listener error (${path}):`, err?.message || err);
    if (onError) onError(err);
  });
  return () => {
    try {
      unsubscribe();
    } catch {}
    try {
      rtdbOff(targetRef, 'value', valueHandler);
    } catch {}
  };
}

// ---------- /users/{uid}/profile ----------

export async function syncUserProfileToRtdb(
  uid: string,
  profile: Record<string, any>
): Promise<{ success: boolean; error?: string }> {
  if (!rtdbInstance || !uid) {
    return { success: false, error: 'RTDB unavailable or unauthenticated UID missing.' };
  }
  try {
    const profileRef = rtdbRef(rtdbInstance, `users/${uid}/profile`);
    const resolvedRole = String(profile.role || 'Applicant').trim() || 'Applicant';
    const isApp = resolvedRole.toLowerCase() === 'applicant' || resolvedRole.toLowerCase() === 'user';
    const cleanProfile: Record<string, any> = {
      uid,
      email: String(profile.email || ''),
      full_name: String(profile.full_name || profile.name || 'TrustX User'),
      role: resolvedRole,
      badge_id: String(
        profile.badge_id ||
          profile.badgeId ||
          (isApp ? `APP-${uid.slice(0, 6).toUpperCase()}` : `TX-${uid.slice(0, 6).toUpperCase()}`)
      ),
      department: String(
        profile.department || (isApp ? 'Applicant Self-Service Portal' : 'Digital Trust Forensic Unit')
      ),
      updatedAt: rtdbServerTimestamp()
    };
    await rtdbUpdate(profileRef, cleanProfile);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'RTDB profile update failed' };
  }
}

export function subscribeToRtdbUserProfile(
  uid: string,
  onData: (profile: Record<string, any> | null) => void,
  onError?: (err: Error) => void
): () => void {
  if (!uid) return () => {};
  return subscribeRtdbNode(
    `users/${uid}/profile`,
    (snap) => (snap.exists() ? (snap.val() as Record<string, any>) : null),
    onData,
    onError
  );
}

// ---------- /users/{uid}/settings ----------

export async function saveUserSettingsToRtdb(
  uid: string,
  settingsPayload: Record<string, any>
): Promise<{ success: boolean; error?: string }> {
  if (!rtdbInstance || !uid) {
    return { success: false, error: 'RTDB unavailable or unauthenticated UID missing.' };
  }
  try {
    const settingsRef = rtdbRef(rtdbInstance, `users/${uid}/settings`);
    await rtdbUpdate(settingsRef, {
      ...settingsPayload,
      updatedAt: rtdbServerTimestamp()
    });
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'RTDB settings update failed' };
  }
}

export function subscribeToRtdbUserSettings(
  uid: string,
  onData: (settingsData: Record<string, any> | null) => void,
  onError?: (err: Error) => void
): () => void {
  if (!uid) return () => {};
  return subscribeRtdbNode(
    `users/${uid}/settings`,
    (snap) => (snap.exists() ? (snap.val() as Record<string, any>) : null),
    onData,
    onError
  );
}

// ---------- /users/{uid}/analysisHistory/{analysisId} ----------

export async function saveAnalysisHistoryToRtdb(
  uid: string,
  report: Record<string, any>
): Promise<{ success: boolean; analysisId?: string; error?: string }> {
  const resolvedReportId = report?.report_id || report?.document_id || report?.case_id;
  if (!rtdbInstance || !uid || !resolvedReportId) {
    return { success: false, error: 'RTDB unavailable, unauthenticated UID, or missing report_id.' };
  }
  const analysisId = String(report.analysis_id || resolvedReportId);
  try {
    const histRef = rtdbRef(rtdbInstance, `users/${uid}/analysisHistory/${analysisId}`);
    const ocrSource = report.ocr_result || report.ocr_findings || null;
    const detected = { ...(ocrSource?.detected_fields || {}) };
    delete detected._page_previews;

    const rawExtractedText = String(ocrSource?.extracted_text || ocrSource?.text || '');
    const boundedExtractedText = rawExtractedText.length > 32000
      ? `${rawExtractedText.slice(0, 32000)}\n...[truncated for RTDB storage]`
      : rawExtractedText;

    const understanding =
      report.document_understanding ||
      detected._understanding ||
      null;

    const summaryText = String(
      ocrSource?.document_summary ||
      understanding?.summary?.content_overview ||
      understanding?.summary?.contentOverview ||
      report.gemini_analysis?.description ||
      report.gemini_analysis?.video_summary ||
      ''
    );

    const compactRecord: Record<string, any> = {
      analysis_id: analysisId,
      report_id: String(resolvedReportId),
      document_id: report.document_id ? String(report.document_id) : null,
      dt_id: String(report.dt_id || ''),
      filename: String(report.filename || report.applicant_name || 'asset'),
      media_type: String(
        report.media_type ||
        (report.file_type === 'application/pdf' || /\.pdf$/i.test(String(report.filename || '')) ? 'document' : 'image')
      ),
      file_format: String(report.file_format || report.file_type || ''),
      file_size_bytes: Number(report.file_size_bytes || 0),
      primary_category: String(report.primary_category || report.category || 'Inconclusive / Requires Manual Review'),
      visual_category: report.visual_category || null,
      trust_score: Number(report.trust_score ?? report.authenticity_score ?? report.assessment?.digital_trust_score ?? 0),
      risk_tier: String(report.risk_tier || report.assessment?.risk_tier || 'MODERATE_RISK_REVIEW'),
      defensible_status: report.defensible_status || report.recommended_action || null,
      review_status: String(report.review_status || report.status || 'PENDING'),
      created_at: String(report.created_at || report.analyzed_at || new Date().toISOString()),
      updatedAt: rtdbServerTimestamp(),
      storage_mode: FIREBASE_STORAGE_ENABLED ? 'firebase_storage' : 'rtdb_metadata_and_summary',
      extracted_text: boundedExtractedText,
      document_summary: summaryText,
      document_understanding: understanding,
      ocr_result: ocrSource
        ? {
            ocr_available: Boolean(ocrSource.ocr_available),
            extracted_text: boundedExtractedText,
            character_count: Number(ocrSource.character_count || rawExtractedText.length || 0),
            confidence_score: ocrSource.confidence_score ?? null,
            language: String(ocrSource.language || 'eng'),
            document_summary: summaryText,
            is_redacted: Boolean(ocrSource.is_redacted ?? true),
            detected_fields: detected
          }
        : null,
      gemini_analysis: report.gemini_analysis || report.ai_detection?.calibration_info?.gemini_analysis || null,
      summary_findings: Array.isArray(report.summary_findings)
        ? report.summary_findings.slice(0, 10)
        : Array.isArray(report.findings)
        ? report.findings.slice(0, 10).map((f: any) => f?.title || f?.description || String(f))
        : []
    };

    await rtdbSet(histRef, compactRecord);
    return { success: true, analysisId };
  } catch (err: any) {
    return { success: false, error: err?.message || 'RTDB analysisHistory write failed' };
  }
}

export async function deleteAnalysisHistoryFromRtdb(
  uid: string,
  analysisId: string
): Promise<{ success: boolean; error?: string }> {
  if (!rtdbInstance || !uid || !analysisId) {
    return { success: false, error: 'RTDB unavailable or invalid arguments.' };
  }
  try {
    await rtdbRemove(rtdbRef(rtdbInstance, `users/${uid}/analysisHistory/${analysisId}`));
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'RTDB analysisHistory delete failed' };
  }
}

export function subscribeToRtdbAnalysisHistory(
  uid: string,
  onData: (reports: Record<string, any>[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!uid) return () => {};
  return subscribeRtdbNode(
    `users/${uid}/analysisHistory`,
    (snap) => {
      if (!snap.exists()) return [];
      const raw = snap.val() as Record<string, any>;
      const items = Object.entries(raw).map(([key, val]) => ({
        analysis_id: key,
        ...(val || {})
      }));
      items.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      return items;
    },
    onData,
    onError
  );
}

// ---------- /users/{uid}/uploads/{uploadId} ----------

export async function createUploadRecordInRtdb(
  uid: string,
  payload: Omit<RtdbUploadRecord, 'uploadId'>,
  customUploadId?: string
): Promise<{ success: boolean; uploadId?: string; error?: string }> {
  if (!rtdbInstance || !uid) {
    return { success: false, error: 'RTDB unavailable or unauthenticated UID missing.' };
  }
  try {
    const baseRef = rtdbRef(rtdbInstance, `users/${uid}/uploads`);
    const targetRef = customUploadId ? rtdbRef(rtdbInstance, `users/${uid}/uploads/${customUploadId}`) : rtdbPush(baseRef);
    const uploadId = customUploadId || targetRef.key || `UPL-${Date.now().toString(36).toUpperCase()}`;
    await rtdbSet(targetRef, {
      ...payload,
      uploadId,
      createdAt: rtdbServerTimestamp(),
      updatedAt: rtdbServerTimestamp()
    });
    return { success: true, uploadId };
  } catch (err: any) {
    return { success: false, error: err?.message || 'RTDB upload record write failed' };
  }
}

export async function updateUploadRecordInRtdb(
  uid: string,
  uploadId: string,
  patch: Partial<RtdbUploadRecord>
): Promise<{ success: boolean; error?: string }> {
  if (!rtdbInstance || !uid || !uploadId) {
    return { success: false, error: 'RTDB unavailable or missing identifiers.' };
  }
  try {
    await rtdbUpdate(rtdbRef(rtdbInstance, `users/${uid}/uploads/${uploadId}`), {
      ...patch,
      updatedAt: rtdbServerTimestamp()
    });
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'RTDB upload update failed' };
  }
}

export function subscribeToRtdbUploads(
  uid: string,
  onData: (uploads: RtdbUploadRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!uid) return () => {};
  return subscribeRtdbNode(
    `users/${uid}/uploads`,
    (snap) => {
      if (!snap.exists()) return [];
      const raw = snap.val() as Record<string, any>;
      return Object.entries(raw)
        .map(([uploadId, val]) => ({ uploadId, ...(val || {}) } as RtdbUploadRecord))
        .sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
    },
    onData,
    onError
  );
}

// ---------- /users/{uid}/notifications/{notificationId} ----------

export async function pushNotificationToRtdb(
  uid: string,
  notification: Omit<RtdbNotificationRecord, 'notificationId' | 'createdAt'>
): Promise<{ success: boolean; notificationId?: string; error?: string }> {
  if (!rtdbInstance || !uid) {
    return { success: false, error: 'RTDB unavailable or unauthenticated UID missing.' };
  }
  try {
    const newRef = rtdbPush(rtdbRef(rtdbInstance, `users/${uid}/notifications`));
    const notificationId = newRef.key || `NTF-${Date.now().toString(36).toUpperCase()}`;
    await rtdbSet(newRef, {
      ...notification,
      notificationId,
      read: notification.read ?? false,
      createdAt: rtdbServerTimestamp()
    });
    return { success: true, notificationId };
  } catch (err: any) {
    return { success: false, error: err?.message || 'RTDB notification push failed' };
  }
}

export async function markNotificationReadInRtdb(
  uid: string,
  notificationId: string
): Promise<{ success: boolean; error?: string }> {
  if (!rtdbInstance || !uid || !notificationId) {
    return { success: false, error: 'RTDB unavailable or missing identifiers.' };
  }
  try {
    await rtdbUpdate(rtdbRef(rtdbInstance, `users/${uid}/notifications/${notificationId}`), {
      read: true,
      readAt: rtdbServerTimestamp()
    });
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'RTDB notification update failed' };
  }
}

export function subscribeToRtdbNotifications(
  uid: string,
  onData: (items: RtdbNotificationRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!uid) return () => {};
  return subscribeRtdbNode(
    `users/${uid}/notifications`,
    (snap) => {
      if (!snap.exists()) return [];
      const raw = snap.val() as Record<string, any>;
      return Object.entries(raw)
        .map(([notificationId, val]) => ({ notificationId, ...(val || {}) } as RtdbNotificationRecord))
        .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    },
    onData,
    onError
  );
}

// ---------- /analysisJobs/{uid}/{jobId} (+ processing_status compat) ----------

export async function setAnalysisJobInRtdb(
  uid: string,
  jobId: string,
  payload: Omit<RealtimeProcessingItem, 'jobId'>
): Promise<{ success: boolean; error?: string }> {
  if (!rtdbInstance || !uid || !jobId) {
    return { success: false, error: 'RTDB unavailable or unauthenticated.' };
  }
  try {
    const jobPayload = {
      ...payload,
      jobId,
      uid,
      updatedAt: rtdbServerTimestamp()
    };
    await rtdbSet(rtdbRef(rtdbInstance, `analysisJobs/${uid}/${jobId}`), jobPayload);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'RTDB analysisJob write failed' };
  }
}

export async function updateAnalysisJobInRtdb(
  uid: string,
  jobId: string,
  patch: Partial<RealtimeProcessingItem>
): Promise<{ success: boolean; error?: string }> {
  if (!rtdbInstance || !uid || !jobId) {
    return { success: false, error: 'RTDB unavailable or unauthenticated.' };
  }
  try {
    await rtdbUpdate(rtdbRef(rtdbInstance, `analysisJobs/${uid}/${jobId}`), {
      ...patch,
      updatedAt: rtdbServerTimestamp()
    });
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'RTDB analysisJob update failed' };
  }
}

export function subscribeToAnalysisJobs(
  uid: string,
  onData: (items: RealtimeProcessingItem[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!uid) return () => {};
  return subscribeRtdbNode(
    `analysisJobs/${uid}`,
    (snap) => {
      if (!snap.exists()) return [];
      const raw = snap.val() as Record<string, any>;
      return Object.entries(raw)
        .map(([jobId, val]) => ({ jobId, ...(val || {}) } as RealtimeProcessingItem))
        .sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
    },
    onData,
    onError
  );
}

export async function setProcessingStatusInRtdb(
  uid: string,
  jobId: string,
  payload: Omit<RealtimeProcessingItem, 'jobId'>
): Promise<{ success: boolean; error?: string }> {
  return setAnalysisJobInRtdb(uid, jobId, payload);
}

export function subscribeToProcessingStatus(
  uid: string,
  onData: (items: RealtimeProcessingItem[]) => void,
  onError?: (err: Error) => void
): () => void {
  return subscribeToAnalysisJobs(uid, onData, onError);
}

export function subscribeToRtdbConnection(onChange: (connected: boolean) => void): () => void {
  if (!rtdbInstance) return () => {};
  const connRef = rtdbRef(rtdbInstance, '.info/connected');
  const handler = (snap: DataSnapshot) => {
    onChange(Boolean(snap.val()));
  };
  const unsubscribe = onValue(connRef, handler);
  return () => {
    try {
      unsubscribe();
    } catch {}
    try {
      rtdbOff(connRef, 'value', handler);
    } catch {}
  };
}

export async function testRealtimeDbPing(): Promise<{
  success: boolean;
  latencyMs: number;
  databaseUrl: string;
  uid?: string;
  readBackVerified?: boolean;
  serverTimestamp?: number;
  error?: string;
}> {
  const start = performance.now();
  const uid = getActiveUid();
  if (!rtdbInstance) {
    return {
      success: false,
      latencyMs: 0,
      databaseUrl: RTDB_DATABASE_URL,
      error: 'Realtime Database client is not initialized.'
    };
  }
  if (!uid) {
    return {
      success: false,
      latencyMs: 0,
      databaseUrl: RTDB_DATABASE_URL,
      error: 'Authenticated user required to run Realtime Database check.'
    };
  }

  try {
    const pingRef = rtdbRef(rtdbInstance, `presence/${uid}`);
    await rtdbSet(pingRef, {
      online: true,
      databaseUrl: RTDB_DATABASE_URL,
      lastSeen: rtdbServerTimestamp()
    });
    const snap = await rtdbGet(pingRef);
    const val = snap.exists() ? snap.val() : null;
    const latencyMs = Math.round(performance.now() - start);
    return {
      success: true,
      latencyMs,
      databaseUrl: RTDB_DATABASE_URL,
      uid,
      readBackVerified: Boolean(val && val.online === true),
      serverTimestamp: val?.lastSeen
    };
  } catch (err: any) {
    const latencyMs = Math.round(performance.now() - start);
    return {
      success: false,
      latencyMs,
      databaseUrl: RTDB_DATABASE_URL,
      uid,
      readBackVerified: false,
      error: err?.message || 'Realtime Database ping failed'
    };
  }
}

export async function syncTelemetryToRealtimeDb(telemetry: Record<string, any>): Promise<{
  success: boolean;
  error?: string;
}> {
  const uid = getActiveUid();
  if (!rtdbInstance || !uid) {
    return { success: false, error: 'Realtime Database not initialized or user unauthenticated.' };
  }
  try {
    const telRef = rtdbRef(rtdbInstance, `users/${uid}/telemetry`);
    await rtdbSet(telRef, {
      ...telemetry,
      updatedAt: rtdbServerTimestamp()
    });
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'RTDB telemetry write failed' };
  }
}

// ==================== FIREBASE STORAGE (AUTHENTICATED PRIVATE UPLOADS) ====================

export async function uploadDocumentToFirebaseStorage(
  uid: string,
  docId: string,
  file: File
): Promise<{
  success: boolean;
  unavailable?: boolean;
  storageMode?: string;
  storagePath?: string;
  downloadUrl?: string;
  error?: string;
}> {
  if (!FIREBASE_STORAGE_ENABLED || !storageInstance) {
    return {
      success: false,
      unavailable: true,
      storageMode: 'rtdb_metadata_only',
      error:
        'Firebase Storage is disabled on the free Spark plan. Extracted OCR text, summaries, and verification metadata are stored in Realtime Database.'
    };
  }
  if (!uid) {
    return { success: false, error: 'User authentication required for Firebase Storage upload.' };
  }
  if (file.size > 25 * 1024 * 1024) {
    return { success: false, error: 'File exceeds 25MB Firebase Storage security limit.' };
  }
  try {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
    const storagePath = `users/${uid}/documents/${docId}/${safeName}`;
    const fileRef = storageRef(storageInstance, storagePath);
    await uploadBytes(fileRef, file, {
      contentType: file.type || 'application/octet-stream',
      customMetadata: { owner_uid: uid, document_id: docId }
    });
    const downloadUrl = await getDownloadURL(fileRef);
    return { success: true, storagePath, downloadUrl };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Firebase Storage upload failed.' };
  }
}

export async function deleteDocumentFromFirebaseStorage(storagePath: string): Promise<void> {
  if (!storageInstance || !storagePath) return;
  try {
    await deleteObject(storageRef(storageInstance, storagePath));
  } catch (err: any) {
    console.warn('[TrustX Storage] Delete warning:', err?.message);
  }
}

// ==================== FIREBASE AUTHENTICATION ====================

export interface FirebaseAuthStatus {
  initialized: boolean;
  signedIn: boolean;
  uid?: string;
  email?: string | null;
  displayName?: string | null;
  emailVerified?: boolean;
  error?: string;
}

export function getFirebaseAuthStatus(): FirebaseAuthStatus {
  if (!authInstance) {
    return {
      initialized: false,
      signedIn: false,
      error: 'Firebase Auth is not initialized in this environment.'
    };
  }
  const user = authInstance.currentUser;
  if (!user) {
    return {
      initialized: true,
      signedIn: false
    };
  }
  return {
    initialized: true,
    signedIn: true,
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    emailVerified: user.emailVerified
  };
}

export function subscribeToAuthState(
  callback: (user: FirebaseUser | null) => void
): () => void {
  if (!authInstance) return () => {};
  return onAuthStateChanged(authInstance, callback);
}

export async function signInFirebaseEmail(
  email: string,
  password: string,
  rememberMe: boolean = true
): Promise<{
  success: boolean;
  uid?: string;
  idToken?: string;
  email?: string | null;
  displayName?: string | null;
  emailVerified?: boolean;
  code?: string;
  error?: string;
}> {
  if (!authInstance) {
    return { success: false, error: 'Firebase Auth unavailable.' };
  }
  try {
    await setAuthSessionPersistence(rememberMe);
    const cred = await signInWithEmailAndPassword(authInstance, email, password);
    const idToken = await cred.user.getIdToken();
    return {
      success: true,
      uid: cred.user.uid,
      idToken,
      email: cred.user.email,
      displayName: cred.user.displayName,
      emailVerified: cred.user.emailVerified
    };
  } catch (err: any) {
    return {
      success: false,
      code: err?.code,
      error: err?.message || 'Firebase Authentication failed.'
    };
  }
}

export async function registerFirebaseEmail(
  email: string,
  password: string,
  fullName?: string,
  rememberMe: boolean = true
): Promise<{
  success: boolean;
  uid?: string;
  idToken?: string;
  email?: string | null;
  emailVerified?: boolean;
  code?: string;
  error?: string;
}> {
  if (!authInstance) {
    return { success: false, error: 'Firebase Auth unavailable.' };
  }
  try {
    await setAuthSessionPersistence(rememberMe);
    const cred = await createUserWithEmailAndPassword(authInstance, email, password);
    if (fullName) {
      await updateProfile(cred.user, { displayName: fullName }).catch(() => {});
    }
    await sendEmailVerification(cred.user).catch(() => {});
    const idToken = await cred.user.getIdToken();
    return {
      success: true,
      uid: cred.user.uid,
      idToken,
      email: cred.user.email,
      emailVerified: cred.user.emailVerified
    };
  } catch (err: any) {
    return {
      success: false,
      code: err?.code,
      error: err?.message || 'Firebase registration failed.'
    };
  }
}

export async function sendUserEmailVerification(): Promise<{ success: boolean; error?: string }> {
  if (!authInstance?.currentUser) {
    return { success: false, error: 'No signed-in Firebase user.' };
  }
  try {
    await sendEmailVerification(authInstance.currentUser);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to send verification email.' };
  }
}

export async function updateFirebaseUserDisplayName(fullName: string): Promise<{ success: boolean; error?: string }> {
  if (!authInstance?.currentUser) {
    return { success: false, error: 'No signed-in Firebase user.' };
  }
  try {
    await updateProfile(authInstance.currentUser, { displayName: fullName });
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to update Firebase display name.' };
  }
}

export async function sendFirebaseResetEmail(email: string): Promise<{
  success: boolean;
  code?: string;
  error?: string;
}> {
  if (!authInstance) {
    return { success: false, error: 'Firebase Auth unavailable.' };
  }
  try {
    await sendPasswordResetEmail(authInstance, email);
    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      code: err?.code,
      error: err?.message || 'Failed to send Firebase password reset email.'
    };
  }
}

export interface OAuthSignInResult {
  success: boolean;
  redirected?: boolean;
  uid?: string;
  idToken?: string;
  email?: string | null;
  displayName?: string | null;
  emailVerified?: boolean;
  code?: string;
  error?: string;
}

async function _finalizeOAuthUser(user: FirebaseUser): Promise<OAuthSignInResult> {
  if (user.emailVerified !== true) {
    await signOutFirebase().catch(() => {});
    return {
      success: false,
      code: 'auth/unverified-email',
      error: 'A verified email address is required for social sign-in.'
    };
  }
  const idToken = await user.getIdToken();
  return {
    success: true,
    uid: user.uid,
    idToken,
    email: user.email,
    displayName: user.displayName,
    emailVerified: user.emailVerified
  };
}

export async function signInWithGoogle(rememberMe: boolean = true): Promise<OAuthSignInResult> {
  if (!authInstance) {
    return { success: false, error: 'Firebase Auth unavailable.' };
  }
  await setAuthSessionPersistence(rememberMe);

  // Capacitor Android/iOS native WebView: use native Firebase Authentication plugin
  if (Capacitor.isNativePlatform()) {
    try {
      const nativePkg = '@capacitor-firebase/authentication';
      const mod: any = await import(/* @vite-ignore */ nativePkg);
      const plugin = mod?.FirebaseAuthentication;
      if (!plugin || typeof plugin.signInWithGoogle !== 'function') {
        return {
          success: false,
          code: 'auth/native-plugin-unavailable',
          error: 'Native Google Sign-In plugin (@capacitor-firebase/authentication) is not installed in this Android build.'
        };
      }
      const nativeRes = await plugin.signInWithGoogle();
      const rawIdToken = nativeRes?.credential?.idToken;
      if (!rawIdToken) {
        return {
          success: false,
          code: 'auth/missing-id-token',
          error: 'Google Sign-In did not return a valid ID token.'
        };
      }
      const cred = await signInWithCredential(authInstance, GoogleAuthProvider.credential(rawIdToken));
      return await _finalizeOAuthUser(cred.user);
    } catch (err: any) {
      return {
        success: false,
        code: err?.code,
        error: err?.message || 'Native Google Sign-In failed.'
      };
    }
  }

  // Web: signInWithPopup with automatic signInWithRedirect fallback when popup is blocked
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const cred = await signInWithPopup(authInstance, provider);
    return await _finalizeOAuthUser(cred.user);
  } catch (err: any) {
    const code = err?.code;
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      try {
        await signInWithRedirect(authInstance, provider);
        return { success: false, redirected: true };
      } catch (redirErr: any) {
        return {
          success: false,
          code: redirErr?.code,
          error: redirErr?.message || 'Google redirect sign-in failed.'
        };
      }
    }
    return {
      success: false,
      code,
      error: err?.message || 'Google sign-in failed.'
    };
  }
}

export async function consumeGoogleRedirectResult(): Promise<OAuthSignInResult | null> {
  if (!authInstance || !isRealBrowserRuntime()) return null;
  try {
    const res = await getRedirectResult(authInstance);
    if (!res?.user) return null;
    return await _finalizeOAuthUser(res.user);
  } catch (err: any) {
    return {
      success: false,
      code: err?.code,
      error: err?.message || 'Unable to complete redirected sign-in.'
    };
  }
}

export async function signInWithMicrosoft(rememberMe: boolean = true): Promise<OAuthSignInResult> {
  if (!authInstance) {
    return { success: false, error: 'Firebase Auth unavailable.' };
  }
  await setAuthSessionPersistence(rememberMe);
  const provider = new OAuthProvider('microsoft.com');
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const cred = await signInWithPopup(authInstance, provider);
    return await _finalizeOAuthUser(cred.user);
  } catch (err: any) {
    const code = err?.code;
    if (code === 'auth/popup-blocked') {
      await signInWithRedirect(authInstance, provider);
      return { success: false, redirected: true };
    }
    return {
      success: false,
      code,
      error: err?.message || 'Microsoft sign-in failed.'
    };
  }
}

export async function linkGoogleToCurrentUser(): Promise<{ success: boolean; error?: string }> {
  if (!authInstance?.currentUser) {
    return { success: false, error: 'Sign in first before linking a Google account.' };
  }
  try {
    const provider = new GoogleAuthProvider();
    await linkWithPopup(authInstance.currentUser, provider);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Unable to link Google account.' };
  }
}

export async function signOutFirebase(): Promise<void> {
  if (!authInstance) return;
  try {
    await firebaseSignOut(authInstance);
  } catch (err: any) {
    console.warn('[TrustX Firebase Auth] Sign-out warning:', err?.message);
  }
}

export async function testFirebaseAuthConnectivity(probeEmail?: string): Promise<{
  success: boolean;
  latencyMs: number;
  signedInUser: string | null;
  methodsChecked: boolean;
  error?: string;
}> {
  const start = performance.now();
  if (!authInstance) {
    return {
      success: false,
      latencyMs: 0,
      signedInUser: null,
      methodsChecked: false,
      error: 'Firebase Auth is not initialized.'
    };
  }

  const targetEmail = probeEmail || authInstance.currentUser?.email;
  if (!targetEmail) {
    return {
      success: true,
      latencyMs: 0,
      signedInUser: null,
      methodsChecked: false
    };
  }

  try {
    await fetchSignInMethodsForEmail(authInstance, targetEmail);
    const latencyMs = Math.round(performance.now() - start);
    return {
      success: true,
      latencyMs,
      signedInUser: authInstance.currentUser?.email || null,
      methodsChecked: true
    };
  } catch (err: any) {
    const latencyMs = Math.round(performance.now() - start);
    return {
      success: false,
      latencyMs,
      signedInUser: authInstance.currentUser?.email || null,
      methodsChecked: false,
      error: err?.message || 'Firebase Auth API check failed.'
    };
  }
}

// ==================== VERIFICATION PORTAL FIRESTORE HELPERS ====================

export async function syncVerificationToFirestore(record: Record<string, any>, ownerUid?: string) {
  if (!record?.application_id) return { success: false, error: 'Missing application_id' };
  const uid = ownerUid || record.applicant_uid || getActiveUid();
  if (!uid) return { success: false, error: 'Authentication required.' };
  try {
    const ref = doc(db, 'verifications', record.application_id);
    await setDoc(
      ref,
      {
        ...record,
        owner_uid: uid,
        cloudSyncedAt: serverTimestamp()
      },
      { merge: true }
    );
    return { success: true, application_id: record.application_id };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Verification Firestore sync failed' };
  }
}

export async function syncPublicVerificationToFirestore(record: Record<string, any>) {
  if (!record?.token_id) return { success: false, error: 'Missing token_id' };
  try {
    const ref = doc(db, 'public_verifications', record.token_id);
    await setDoc(
      ref,
      {
        token_id: String(record.token_id),
        tid: record.tid ? String(record.tid) : null,
        certificate_id: record.certificate_id ? String(record.certificate_id) : null,
        verified_name: record.status === 'Verified' ? String(record.applicant_name || '') : null,
        credential_type: record.credential_type ? String(record.credential_type) : null,
        status: String(record.status || 'Under Review'),
        issued_at: record.certificate_issued_at || record.verified_at || record.updated_at || null,
        integrity_hash: record.certificate_hash ? String(record.certificate_hash) : null,
        scope: 'Document OCR, Biometric Liveness & Authorized Officer Review',
        revoked: record.status === 'Rejected',
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Public verification sync failed' };
  }
}

export async function lookupPublicVerificationInFirestore(tokenId: string) {
  if (!tokenId) return null;
  try {
    const snap = await getDoc(doc(db, 'public_verifications', tokenId.trim()));
    return snap.exists() ? snap.data() : null;
  } catch {
    return null;
  }
}

export function subscribeToApplicantVerifications(
  uid: string,
  onData: (items: Record<string, any>[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!uid) return () => {};
  const q = query(collection(db, 'verifications'), where('owner_uid', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data());
      items.sort((a, b) => String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || '')));
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeToOfficerVerifications(
  onData: (items: Record<string, any>[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'verifications'), where('status', '!=', 'Draft'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data());
      items.sort((a, b) => String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || '')));
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export default app;
