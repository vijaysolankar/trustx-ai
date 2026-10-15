import {
  HealthInfo,
  CaseRecord,
  AuditBlock,
  SyntheticPersona,
  ReviewAction
} from './types';

const API_BASE = '/api';

export async function fetchHealth(): Promise<HealthInfo> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error(`Health check failed: ${res.statusText}`);
  return res.json();
}

export async function fetchConfig(): Promise<any> {
  const res = await fetch(`${API_BASE}/config`);
  if (!res.ok) throw new Error(`Config fetch failed: ${res.statusText}`);
  return res.json();
}

export async function fetchCases(status?: string, riskTier?: string): Promise<CaseRecord[]> {
  const params = new URLSearchParams();
  if (status) params.append('status', status);
  if (riskTier) params.append('risk_tier', riskTier);
  const res = await fetch(`${API_BASE}/cases?${params.toString()}`);
  if (!res.ok) throw new Error(`Failed to fetch cases: ${res.statusText}`);
  return res.json();
}

export async function fetchCase(caseId: string): Promise<CaseRecord> {
  const res = await fetch(`${API_BASE}/cases/${caseId}`);
  if (!res.ok) throw new Error(`Failed to fetch case ${caseId}: ${res.statusText}`);
  return res.json();
}

export async function submitCaseDecision(
  caseId: string,
  decision: ReviewAction,
  reviewerId: string,
  reviewerNotes: string,
  overrideReason?: string
): Promise<CaseRecord> {
  const res = await fetch(`${API_BASE}/cases/${caseId}/decision`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      decision,
      reviewer_id: reviewerId,
      reviewer_notes: reviewerNotes,
      override_reason: overrideReason
    })
  });
  if (!res.ok) throw new Error(`Failed to submit decision: ${res.statusText}`);
  return res.json();
}

export async function fetchAuditChain(): Promise<AuditBlock[]> {
  const res = await fetch(`${API_BASE}/audit/chain`);
  if (!res.ok) throw new Error(`Failed to fetch audit chain: ${res.statusText}`);
  return res.json();
}

export async function verifyAuditLedger(): Promise<{
  is_valid: boolean;
  total_blocks: number;
  broken_at_index: number | null;
  message: string;
}> {
  const res = await fetch(`${API_BASE}/audit/verify`, { method: 'POST' });
  if (!res.ok) throw new Error(`Failed to verify audit ledger: ${res.statusText}`);
  return res.json();
}

export async function fetchSyntheticPersonas(): Promise<SyntheticPersona[]> {
  const res = await fetch(`${API_BASE}/synthetic/personas`);
  if (!res.ok) throw new Error(`Failed to fetch synthetic personas: ${res.statusText}`);
  return res.json();
}

export async function runSyntheticScenario(personaId: string): Promise<CaseRecord> {
  const res = await fetch(`${API_BASE}/synthetic/run-scenario/${personaId}`, { method: 'POST' });
  if (!res.ok) throw new Error(`Failed to run scenario ${personaId}: ${res.statusText}`);
  return res.json();
}

export async function generateAllScenarios(): Promise<{ message: string; case_ids: string[] }> {
  const res = await fetch(`${API_BASE}/synthetic/generate-all`, { method: 'POST' });
  if (!res.ok) throw new Error(`Failed to generate scenarios: ${res.statusText}`);
  return res.json();
}

export async function submitAssessment(formData: FormData): Promise<CaseRecord> {
  const res = await fetch(`${API_BASE}/assess`, {
    method: 'POST',
    body: formData
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || `Assessment submission failed: ${res.statusText}`);
  }
  return res.json();
}
