import { CaseRecord, AuditBlock, SyntheticPersona, AuthUser, DocumentAnalysisReport } from './types';

// Fake/demo records intentionally removed: runtime relies exclusively on authenticated backend & Firestore data.
export const MOCK_USERS: Record<string, AuthUser> = {};
export const INITIAL_MOCK_CASES: CaseRecord[] = [];
export const INITIAL_MOCK_AUDIT_CHAIN: AuditBlock[] = [];
export const MOCK_SYNTHETIC_PERSONAS: SyntheticPersona[] = [];
export const INITIAL_MOCK_DOCUMENT_REPORTS: DocumentAnalysisReport[] = [];
