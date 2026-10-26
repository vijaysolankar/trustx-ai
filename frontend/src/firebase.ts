/**
 * TrustX AI - Firebase & Cloud Firestore Client
 * Configured for Firebase Project: trustx-ai
 */

import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  Firestore,
  collection,
  addDoc,
  setDoc,
  doc,
  getDocs,
  getDoc,
  query,
  limit,
  serverTimestamp,
  getCountFromServer
} from 'firebase/firestore';

// Official Firebase Configuration for trustx-ai
export const firebaseConfig = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || "AIzaSyAAce5PpXFrCKC5SEkLasQZzMkNiV4Ztvc",
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || "trustx-ai.firebaseapp.com",
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || "trustx-ai",
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || "trustx-ai.firebasestorage.app",
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || "929833330216",
  appId: import.meta.env?.VITE_FIREBASE_APP_ID || "1:929833330216:web:05c192c945beb05ecef71d"
};

// Initialize Firebase safely (prevents duplicate instance initialization during HMR)
export const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize Cloud Firestore
export const db: Firestore = getFirestore(app);

/**
 * Add or sync a user document to Firestore "users" collection
 */
export async function syncUserProfileToFirestore(userData: {
  id?: string;
  email?: string;
  full_name?: string;
  role?: string;
  first?: string;
  last?: string;
}) {
  try {
    const userId = userData.id || (userData.email ? userData.email.replace(/[@.]/g, '_') : `user_${Date.now()}`);
    const userRef = doc(db, "users", userId);
    await setDoc(userRef, {
      ...userData,
      updatedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, id: userId };
  } catch (error: any) {
    console.warn("[TrustX Firebase] User sync warning:", error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Persist or update an identity verification case in Firestore
 */
export async function syncCaseToFirestore(caseRecord: any) {
  if (!caseRecord || !caseRecord.case_id) return { success: false, error: "Missing case_id" };
  try {
    const caseDocRef = doc(db, "cases", caseRecord.case_id);
    await setDoc(caseDocRef, {
      ...caseRecord,
      cloudSyncedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, case_id: caseRecord.case_id };
  } catch (error: any) {
    console.warn("[TrustX Firebase] Case sync warning:", error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Persist an immutable cryptographic audit ledger block to Firestore
 */
export async function logAuditToFirestore(auditBlock: any) {
  try {
    const blockIndex = String(auditBlock.index ?? Date.now());
    const auditDocRef = doc(db, "audit_ledger", `block_${blockIndex}`);
    await setDoc(auditDocRef, {
      ...auditBlock,
      cloudSyncedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, id: auditDocRef.id };
  } catch (error: any) {
    console.warn("[TrustX Firebase] Audit sync warning:", error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Persist a media authenticity forensic report to Firestore
 */
export async function syncMediaReportToFirestore(report: any) {
  if (!report || !report.report_id) return { success: false, error: "Missing report_id" };
  try {
    const reportRef = doc(db, "media_reports", report.report_id);
    await setDoc(reportRef, {
      ...report,
      cloudSyncedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, id: report.report_id };
  } catch (error: any) {
    console.warn("[TrustX Firebase] Media report sync warning:", error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Bulk synchronize local cases to Cloud Firestore
 */
export async function bulkSyncCasesToFirestore(cases: any[]): Promise<{ synced: number; failed: number }> {
  let synced = 0;
  let failed = 0;
  for (const c of cases) {
    try {
      const res = await syncCaseToFirestore(c);
      if (res.success) synced++;
      else failed++;
    } catch {
      failed++;
    }
  }
  return { synced, failed };
}

/**
 * Bulk synchronize local audit ledger blocks to Cloud Firestore
 */
export async function bulkSyncAuditChainToFirestore(chain: any[]): Promise<{ synced: number; failed: number }> {
  let synced = 0;
  let failed = 0;
  for (const block of chain) {
    try {
      const res = await logAuditToFirestore(block);
      if (res.success) synced++;
      else failed++;
    } catch {
      failed++;
    }
  }
  return { synced, failed };
}

/**
 * Test connectivity & latency to Cloud Firestore
 */
export async function testFirestorePing(): Promise<{ success: boolean; latencyMs: number; error?: string }> {
  const start = performance.now();
  try {
    const pingRef = doc(db, "_system_ping", "healthcheck");
    await setDoc(pingRef, {
      pingAt: serverTimestamp(),
      clientTime: new Date().toISOString()
    });
    const latencyMs = Math.round(performance.now() - start);
    return { success: true, latencyMs };
  } catch (err: any) {
    const latencyMs = Math.round(performance.now() - start);
    return { success: false, latencyMs, error: err.message };
  }
}

/**
 * Fetch counts of records in Cloud Firestore collections
 */
export async function getFirestoreStats(): Promise<{
  connected: boolean;
  casesCount: number;
  auditCount: number;
  reportsCount: number;
  usersCount: number;
  error?: string;
}> {
  try {
    const [casesSnap, auditSnap, reportsSnap, usersSnap] = await Promise.all([
      getCountFromServer(collection(db, "cases")),
      getCountFromServer(collection(db, "audit_ledger")),
      getCountFromServer(collection(db, "media_reports")),
      getCountFromServer(collection(db, "users"))
    ]);

    return {
      connected: true,
      casesCount: casesSnap.data().count,
      auditCount: auditSnap.data().count,
      reportsCount: reportsSnap.data().count,
      usersCount: usersSnap.data().count
    };
  } catch (err: any) {
    return {
      connected: false,
      casesCount: 0,
      auditCount: 0,
      reportsCount: 0,
      usersCount: 0,
      error: err.message
    };
  }
}

export default app;
