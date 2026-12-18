import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowLeft,
  Hash,
  Award,
  FileCheck2
} from 'lucide-react';
import { verifyPublicToken } from '../../api';
import { PublicTokenVerificationResult } from '../../types';
import { GlassCard, TrustXLogo, ThemeToggle, AmbientBackground } from '../ui';
import { ShareCredentialCard } from './ShareCredentialCard';

interface PublicVerifyViewProps {
  initialToken?: string;
  initialCertId?: string;
  embedded?: boolean;
  onBackToLogin?: () => void;
}

export const PublicVerifyView: React.FC<PublicVerifyViewProps> = ({
  initialToken = '',
  initialCertId = '',
  embedded = false,
  onBackToLogin
}) => {
  const [queryToken, setQueryToken] = useState(initialToken);
  const [queryCertId, setQueryCertId] = useState(initialCertId);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PublicTokenVerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runLookup = async (tok: string, certId?: string) => {
    const clean = tok.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await verifyPublicToken(clean, certId);
      setResult(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to verify token at this time.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let urlCertId = initialCertId;
    if (!urlCertId && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      urlCertId = params.get('id') || '';
    }
    if (urlCertId) {
      setQueryCertId(urlCertId);
    }
    if (initialToken.trim()) {
      setQueryToken(initialToken);
      runLookup(initialToken, urlCertId || undefined);
    }
  }, [initialToken, initialCertId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runLookup(queryToken, queryCertId || undefined);
  };

  const innerContent = (
    <div className={embedded ? 'w-full space-y-6' : 'relative z-10 max-w-3xl mx-auto space-y-6'}>
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {onBackToLogin && (
              <button
                type="button"
                onClick={onBackToLogin}
                className="px-3 py-2 rounded-xl bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-[var(--tx-cta)]" />
                <span>Back to Portal</span>
              </button>
            )}
            <TrustXLogo variant="compact" size="md" theme="auto" />
          </div>
          <ThemeToggle variant="compact" size="sm" />
        </div>
      )}

        <GlassCard variant="panel" className="p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] flex items-center justify-center mx-auto shadow-md">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              TrustX AI Public Credential &amp; Certificate Verification
            </h1>
            <p className="text-xs sm:text-sm text-[var(--tx-muted)] max-w-xl mx-auto">
              Verify the authenticity of a TrustX ID (TID), Verification Token (VTOK), or Certificate ID issued by the TrustX AI Verification Authority.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--tx-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={queryToken}
                onChange={(e) => setQueryToken(e.target.value)}
                placeholder="Enter Token ID (VTOK-...), TrustX ID (TID-...), or Certificate ID (CERT-...)"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-input text-xs sm:text-sm font-mono focus:outline-none"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading || !queryToken.trim()}
              className="px-5 py-2.5 rounded-xl tx-btn-primary text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{loading ? 'Verifying...' : 'Verify Record'}</span>
            </button>
          </form>

          {error && (
            <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border-2 border-[var(--tx-cta)] text-xs font-semibold flex items-center gap-2" role="alert">
              <ShieldAlert className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div
              data-testid="public-verify-result"
              className={`p-5 rounded-2xl border-2 space-y-4 ${
                result.valid
                  ? 'bg-emerald-500/10 border-emerald-500/40'
                  : result.status === 'Not Found' || result.status === 'Invalid' || result.status === 'Revoked'
                  ? 'bg-red-500/10 border-red-500/40'
                  : 'bg-amber-500/10 border-amber-500/40'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--tx-border)] pb-3">
                <div className="flex items-center gap-3">
                  {result.valid ? (
                    <CheckCircle2 className="w-7 h-7 text-emerald-500 shrink-0" />
                  ) : result.status === 'Not Found' || result.status === 'Invalid' || result.status === 'Revoked' ? (
                    <XCircle className="w-7 h-7 text-red-500 shrink-0" />
                  ) : (
                    <Clock className="w-7 h-7 text-amber-500 shrink-0" />
                  )}
                  <div>
                    <div className="text-sm sm:text-base font-extrabold">
                      {result.valid
                        ? 'Authentic Verified Digital Identity'
                        : result.status === 'Not Found'
                        ? 'Verification Record Not Found'
                        : `Verification Status: ${result.status}`}
                    </div>
                    <div className="text-[11px] text-[var(--tx-muted)]">{result.issuer}</div>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold border border-[var(--tx-border)] bg-[var(--tx-surface)]">
                  {result.status}
                </span>
              </div>

              {(result.tid || result.token_id || result.certificate_id) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {result.verified_name && (
                    <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Verified Holder</span>
                      <span className="font-bold text-sm">{result.verified_name}</span>
                    </div>
                  )}
                  {result.tid && (
                    <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block flex items-center gap-1">
                        <Award className="w-3 h-3 text-[var(--tx-cta)]" /> TrustX ID (TID)
                      </span>
                      <span className="font-mono font-bold text-sm">{result.tid}</span>
                    </div>
                  )}
                  {result.token_id && (
                    <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Verification Token ID</span>
                      <span className="font-mono font-bold">{result.token_id}</span>
                    </div>
                  )}
                  {result.certificate_id && (
                    <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block flex items-center gap-1">
                        <FileCheck2 className="w-3 h-3 text-[var(--tx-cta)]" /> Certificate ID
                      </span>
                      <span className="font-mono font-bold">{result.certificate_id}</span>
                    </div>
                  )}
                  {result.credential_type && (
                    <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Credential Type</span>
                      <span className="font-semibold">{result.credential_type}</span>
                    </div>
                  )}
                  {result.verification_date && (
                    <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Verification Date</span>
                      <span className="font-mono">{result.verification_date}</span>
                    </div>
                  )}
                  {result.integrity_hash && (
                    <div className="sm:col-span-2 p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block flex items-center gap-1">
                        <Hash className="w-3 h-3 text-[var(--tx-cta)]" /> Digital Integrity Hash (SHA-256)
                      </span>
                      <span className="font-mono text-[11px] break-all">{result.integrity_hash}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="text-[11px] text-[var(--tx-muted)] space-y-1 pt-2 border-t border-[var(--tx-border)]">
                <div><strong>Scope:</strong> {result.scope}</div>
                <div className="italic">{result.disclaimer}</div>
              </div>

              {(result.token_id || result.tid) && (
                <ShareCredentialCard
                  token={result.token_id || result.tid || ''}
                  certId={result.certificate_id || undefined}
                />
              )}
            </div>
          )}
        </GlassCard>
      </div>
  );

  if (embedded) {
    return innerContent;
  }

  return (
    <div className="min-h-[100dvh] w-full relative overflow-y-auto bg-transparent text-[var(--tx-text)] px-4 py-6 sm:py-10">
      <AmbientBackground />
      {innerContent}
    </div>
  );
};
