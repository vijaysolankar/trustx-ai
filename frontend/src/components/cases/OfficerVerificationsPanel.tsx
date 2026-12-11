import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Clock,
  FileText,
  ScanFace,
  Award
} from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import {
  ApplicantVerificationStatus,
  OfficerVerificationRecord,
  ToastMessage
} from '../../types';
import {
  fetchOfficerVerifications,
  submitOfficerVerificationDecision
} from '../../api';
import { subscribeToOfficerVerifications } from '../../firebase';

interface OfficerVerificationsPanelProps {
  onNotify?: (type: ToastMessage['type'], title: string, message: string) => void;
  onUpdated?: () => void;
}

export const OfficerVerificationsPanel: React.FC<OfficerVerificationsPanelProps> = ({
  onNotify,
  onUpdated
}) => {
  const [applications, setApplications] = useState<OfficerVerificationRecord[]>([]);
  const [selected, setSelected] = useState<OfficerVerificationRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [applicantFeedback, setApplicantFeedback] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const items = await fetchOfficerVerifications(statusFilter === 'ALL' ? undefined : statusFilter);
      setApplications(items);
      setSelected((curr) =>
        curr ? items.find((i) => i.application_id === curr.application_id) || items[0] || null : items[0] || null
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  useEffect(() => {
    const unsub = subscribeToOfficerVerifications((fsItems) => {
      if (fsItems.length > 0) {
        setApplications((prev) => {
          const map = new Map<string, OfficerVerificationRecord>();
          for (const p of prev) map.set(p.application_id, p);
          for (const raw of fsItems) {
            const rec = raw as OfficerVerificationRecord;
            if (rec.application_id) {
              map.set(rec.application_id, { ...(map.get(rec.application_id) || {}), ...rec });
            }
          }
          return Array.from(map.values()).sort((a, b) =>
            String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || ''))
          );
        });
      }
    });
    return () => unsub();
  }, []);

  const handleDecision = async (newStatus: ApplicantVerificationStatus) => {
    if (!selected) return;
    if ((newStatus === 'Action Required' || newStatus === 'Rejected') && !applicantFeedback.trim()) {
      onNotify?.(
        'warning',
        'Applicant Feedback Required',
        'Please provide clear instructions or reason for the applicant before submitting.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const updated = await submitOfficerVerificationDecision(selected.application_id, {
        status: newStatus,
        applicant_feedback: applicantFeedback.trim() || undefined,
        internal_reviewer_notes: internalNotes.trim() || undefined
      });
      setApplications((prev) =>
        prev.map((a) => (a.application_id === updated.application_id ? updated : a))
      );
      setSelected(updated);
      setApplicantFeedback('');
      setInternalNotes('');
      onUpdated?.();
      onNotify?.(
        newStatus === 'Verified' ? 'success' : newStatus === 'Rejected' ? 'error' : 'info',
        'Applicant Verification Updated',
        `${updated.applicant_name} (${updated.tid || updated.application_id}) set to ${newStatus}.`
      );
    } catch (err: any) {
      onNotify?.('error', 'Update Failed', err?.message || 'Unable to update verification status.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlassCard className="p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--tx-border)] pb-3">
        <div>
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--tx-cta)]" />
            <span>Applicant Portal Submissions ({applications.length})</span>
          </h3>
          <p className="text-[11px] text-[var(--tx-muted)] mt-0.5">
            Review submitted applicant packages, adjudicate TID verification, and issue official PDF certificates.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl glass-input text-xs cursor-pointer"
            aria-label="Filter applicant submissions by status"
          >
            <option value="ALL">All Submissions</option>
            <option value="Under Review">Under Review</option>
            <option value="Verification In Progress">Verification In Progress</option>
            <option value="Action Required">Action Required</option>
            <option value="Verified">Verified</option>
            <option value="Rejected">Rejected</option>
          </select>
          <button
            type="button"
            onClick={loadApplications}
            disabled={loading}
            className="p-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] cursor-pointer"
            aria-label="Refresh applicant submissions"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {applications.length === 0 ? (
        <div className="py-8 text-center text-xs text-[var(--tx-muted)]">
          No submitted applicant verification records found.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {applications.map((app) => (
              <button
                key={app.application_id}
                type="button"
                onClick={() => setSelected(app)}
                className={`w-full p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  selected?.application_id === app.application_id
                    ? 'bg-[var(--tx-highlight)] border-[var(--tx-cta)]'
                    : 'bg-[var(--tx-bg)] border-[var(--tx-border)] hover:bg-[var(--tx-highlight)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-xs truncate">{app.applicant_name}</strong>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border border-[var(--tx-border)] bg-[var(--tx-surface)] shrink-0">
                    {app.status}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--tx-muted)] font-mono mt-1 truncate">
                  {app.tid || app.application_id} • {app.credential_type}
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-7">
            {selected ? (
              <div className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--tx-border)] pb-3">
                  <div>
                    <div className="text-sm font-extrabold">{selected.applicant_name}</div>
                    <div className="text-[11px] font-mono text-[var(--tx-muted)]">
                      {selected.application_id} • TID: {selected.tid || 'Pending'} • Token: {selected.token_id || 'Pending'}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold border border-[var(--tx-border)] bg-[var(--tx-surface)]">
                    {selected.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-2.5 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                    <span className="text-[10px] text-[var(--tx-muted)] flex items-center gap-1">
                      <FileText className="w-3 h-3 text-[var(--tx-cta)]" /> Doc Check
                    </span>
                    <strong className="block mt-0.5">{selected.document_verification_status}</strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                    <span className="text-[10px] text-[var(--tx-muted)] flex items-center gap-1">
                      <ScanFace className="w-3 h-3 text-[var(--tx-cta)]" /> Selfie/Liveness
                    </span>
                    <strong className="block mt-0.5">{selected.selfie_liveness_status}</strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                    <span className="text-[10px] text-[var(--tx-muted)] block">Trust Score</span>
                    <strong className="font-mono block mt-0.5">
                      {selected.forensic_summary?.digital_trust_score ?? '--'} / 100
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                    <span className="text-[10px] text-[var(--tx-muted)] flex items-center gap-1">
                      <Award className="w-3 h-3 text-[var(--tx-cta)]" /> Certificate
                    </span>
                    <strong className="font-mono block mt-0.5 truncate">
                      {selected.certificate_id || 'Not Issued'}
                    </strong>
                  </div>
                </div>

                {selected.consistency_checks && selected.consistency_checks.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-[var(--tx-border)] bg-[var(--tx-surface)]">
                    <table className="w-full text-left text-[11px]">
                      <thead>
                        <tr className="border-b border-[var(--tx-border)] bg-[var(--tx-bg)]">
                          <th className="py-1.5 px-2.5">Field</th>
                          <th className="py-1.5 px-2.5">Submitted</th>
                          <th className="py-1.5 px-2.5">OCR Observed</th>
                          <th className="py-1.5 px-2.5">Match</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selected.consistency_checks.map((c, idx) => (
                          <tr key={idx} className="border-t border-[var(--tx-border)]">
                            <td className="py-1.5 px-2.5 font-semibold">{c.field_name}</td>
                            <td className="py-1.5 px-2.5 font-mono">{c.expected_value}</td>
                            <td className="py-1.5 px-2.5 font-mono">{c.observed_value || '—'}</td>
                            <td className="py-1.5 px-2.5 font-bold">{c.match_status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="space-y-2.5 pt-2 border-t border-[var(--tx-border)]">
                  <div>
                    <label className="block text-[11px] font-bold mb-1">
                      Applicant-Facing Instructions / Decision Reason (Visible to Applicant)
                    </label>
                    <input
                      type="text"
                      value={applicantFeedback}
                      onChange={(e) => setApplicantFeedback(e.target.value)}
                      placeholder="e.g. Please re-upload a clearer uncropped front image of your PAN card."
                      className="w-full px-3 py-2 rounded-xl glass-input text-xs focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">
                      Internal Reviewer Notes (Officer-Only, Never Shown to Applicant)
                    </label>
                    <textarea
                      rows={2}
                      value={internalNotes}
                      onChange={(e) => setInternalNotes(e.target.value)}
                      placeholder="Internal forensic rationale & compliance observations..."
                      className="w-full px-3 py-2 rounded-xl glass-input text-xs focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDecision('Verified')}
                      className="px-3.5 py-2 rounded-xl tx-btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve &amp; Issue Certificate</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDecision('Verification In Progress')}
                      className="px-3.5 py-2 rounded-xl bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Clock className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                      <span>Mark In Progress</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDecision('Action Required')}
                      className="px-3.5 py-2 rounded-xl tx-badge-warning text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Request Info</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDecision('Rejected')}
                      className="px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-600 dark:text-red-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-[var(--tx-muted)]">
                Select an applicant submission to review.
              </div>
            )}
          </div>
        </div>
      )}
    </GlassCard>
  );
};
