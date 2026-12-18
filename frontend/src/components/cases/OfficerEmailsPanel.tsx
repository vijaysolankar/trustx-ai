import React, { useState, useEffect, useCallback } from 'react';
import { Mail, RefreshCw, Send, Clock, CheckCircle2, AlertTriangle } from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import { EmailOutboxItem, ToastMessage } from '../../types';
import { fetchOfficerEmails, retryOfficerEmails } from '../../api';

interface OfficerEmailsPanelProps {
  onNotify?: (type: ToastMessage['type'], title: string, message: string) => void;
}

export const OfficerEmailsPanel: React.FC<OfficerEmailsPanelProps> = ({ onNotify }) => {
  const [emails, setEmails] = useState<EmailOutboxItem[]>([]);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState<EmailOutboxItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadEmails = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchOfficerEmails(100);
      const list = res.emails || [];
      setEmails(list);
      setSmtpConfigured(Boolean(res.smtp_configured));
      setSelectedEmail((curr) =>
        curr ? list.find((m) => m.email_id === curr.email_id) || list[0] || null : list[0] || null
      );
    } catch (err: any) {
      setError(err?.message || 'Unable to load official email outbox.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEmails();
  }, [loadEmails]);

  const pendingCount = emails.filter(
    (m) =>
      m.delivery_status === 'delivery_pending' ||
      m.delivery_status === 'delivery_failed' ||
      m.delivery_status === 'smtp_not_configured'
  ).length;

  const handleRetry = async (emailId?: string) => {
    setRetrying(true);
    try {
      const res = await retryOfficerEmails(emailId);
      onNotify?.(
        res.smtp_configured ? (res.failed > 0 ? 'warning' : 'success') : 'info',
        res.smtp_configured ? 'Email Delivery Retried' : 'SMTP Not Configured',
        res.message
      );
      await loadEmails();
    } catch (err: any) {
      onNotify?.('error', 'Retry Failed', err?.message || 'Unable to retry email delivery.');
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="space-y-4">
      <GlassCard className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <Mail className="w-5 h-5 text-[var(--tx-cta)]" />
            <span>Official TrustX AI Email Outbox ({emails.length})</span>
          </h2>
          <p className="text-xs text-[var(--tx-muted)] mt-0.5">
            Audit all branded letterhead notifications, monitor SMTP delivery states, and retry queued dispatches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={retrying || pendingCount === 0}
            onClick={() => handleRetry()}
            className="px-3.5 py-2 rounded-xl tx-btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{retrying ? 'Retrying...' : `Retry Pending (${pendingCount})`}</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={loadEmails}
            className="px-3 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </GlassCard>

      {!smtpConfigured && (
        <div
          data-testid="officer-smtp-pending-banner"
          className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs flex items-start gap-2.5"
        >
          <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">SMTP Transport Not Configured — Outbox Fallback Active</div>
            <p className="text-[var(--tx-muted)] mt-0.5">
              Emails are rendered with the official TrustX AI HTML letterhead and queued in{' '}
              <span className="font-mono">data/email_outbox.json</span> with status{' '}
              <span className="font-mono font-semibold">delivery_pending</span>. Configure{' '}
              <span className="font-mono">SMTP_HOST</span> on the backend, then click Retry Pending.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={loadEmails}
            className="px-2.5 py-1 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[11px] font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {emails.length === 0 ? (
        <GlassCard className="p-8 text-center text-xs text-[var(--tx-muted)]">
          No official email dispatches recorded in the outbox yet.
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-2 max-h-[560px] overflow-y-auto pr-1">
            {emails.map((mail) => (
              <button
                key={mail.email_id}
                type="button"
                onClick={() => setSelectedEmail(mail)}
                className={`w-full p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  selectedEmail?.email_id === mail.email_id
                    ? 'bg-[var(--tx-highlight)] border-[var(--tx-cta)]'
                    : 'glass-card hover:bg-[var(--tx-highlight)] border-[var(--tx-border)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                    {mail.verification_status || mail.event_type}
                  </span>
                  <span className="text-[10px] text-[var(--tx-muted)] font-mono">{mail.sent_at}</span>
                </div>
                <div className="text-xs font-bold mt-1.5 truncate">{mail.subject}</div>
                <div className="text-[11px] text-[var(--tx-muted)] truncate mt-0.5">
                  To: {mail.applicant_name} ({mail.recipient_email})
                </div>
                <div className="text-[10px] mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full font-mono font-semibold inline-flex items-center gap-1 ${
                      mail.delivery_status === 'sent'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : mail.delivery_status === 'delivery_failed'
                          ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {mail.delivery_status === 'sent' ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : mail.delivery_status === 'delivery_failed' ? (
                      <AlertTriangle className="w-3 h-3" />
                    ) : (
                      <Clock className="w-3 h-3" />
                    )}
                    <span>{mail.delivery_status}</span>
                  </span>
                  {mail.tid && <span className="font-mono text-[var(--tx-muted)]">{mail.tid}</span>}
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-7">
            <GlassCard className="p-4">
              {selectedEmail ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--tx-border)] pb-2.5">
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{selectedEmail.subject}</div>
                      <div className="text-[11px] text-[var(--tx-muted)]">
                        {selectedEmail.delivery_detail}
                      </div>
                    </div>
                    {selectedEmail.delivery_status !== 'sent' && (
                      <button
                        type="button"
                        disabled={retrying}
                        onClick={() => handleRetry(selectedEmail.email_id)}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3 h-3 text-[var(--tx-cta)]" />
                        <span>Retry This Email</span>
                      </button>
                    )}
                  </div>
                  <iframe
                    title={selectedEmail.subject}
                    srcDoc={selectedEmail.html_body}
                    sandbox=""
                    className="w-full h-[460px] rounded-xl border border-[var(--tx-border)] bg-white"
                  />
                </div>
              ) : (
                <div className="py-16 text-center text-xs text-[var(--tx-muted)]">
                  Select an email dispatch to inspect the rendered TrustX AI letterhead.
                </div>
              )}
            </GlassCard>
          </div>
        </div>
      )}
    </div>
  );
};
