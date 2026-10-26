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
  where,
  orderBy,
  limit,
  Timestamp,
  serverTimestamp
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

// Initialize Firebase safely (preventing multiple initialization)
export const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize Cloud Firestore
export const db: Firestore = getFirestore(app);

/**
 * Add a user document to Firestore "users" collection
 */
export async function addUser(userData: { first: string; last: string; born?: number; email?: string; role?: string }) {
  try {
    const docRef = await addDoc(collection(db, "users"), {
      ...userData,
      createdAt: serverTimestamp()
    });
    console.log("[TrustX Firebase] User document written with ID:", docRef.id);
    return { success: true, id: docRef.id };
  } catch (error: any) {
    console.error("[TrustX Firebase] Error adding user document:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Persist an audit block or case record to Firestore
 */
export async function syncCaseToFirestore(caseRecord: any) {
  if (!caseRecord || !caseRecord.case_id) return { success: false, error: "Missing case_id" };
  try {
    const caseDocRef = doc(db, "cases", caseRecord.case_id);
    await setDoc(caseDocRef, {
      ...caseRecord,
      syncedAt: serverTimestamp()
    }, { merge: true });
    return { success: true, case_id: caseRecord.case_id };
  } catch (error: any) {
    console.warn("[TrustX Firebase] Case sync failed (may require active Firestore database/rules):", error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Log a forensic audit transaction to Firestore
 */
export async function logAuditToFirestore(auditBlock: any) {
  try {
    const auditDocRef = await addDoc(collection(db, "audit_ledger"), {
      ...auditBlock,
      loggedAt: serverTimestamp()
    });
    return { success: true, id: auditDocRef.id };
  } catch (error: any) {
    console.warn("[TrustX Firebase] Audit log sync failed:", error.message);
    return { success: false, error: error.message };
  }
}

export default app;
