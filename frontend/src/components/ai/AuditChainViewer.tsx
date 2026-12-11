import React, { useState, useEffect } from 'react';
import { fetchAuditChain, verifyAuditLedger } from '../../api';
import { AuditBlock } from '../../types';
import { GlassCard } from '../ui/GlassCard';
import {
  Database,
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  CheckCircle2,
  Clock
} from 'lucide-react';

export const AuditChainViewer: React.FC = () => {
  const [blocks, setBlocks] = useState<AuditBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState<{
    is_valid: boolean;
    total_blocks: number;
    broken_at_index: number | null;
    message: string;
  } | null>(null);

  useEffect(() => {
    loadChain();
  }, []);

  const loadChain = async () => {
    setLoading(true);
    try {
      const data = await fetchAuditChain();
      setBlocks(data);
    } catch (err: any) {
      console.error('Failed to load audit chain:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    setVerifying(true);
    try {
      const res = await verifyAuditLedger();
      setVerificationResult(res);
    } catch (err: any) {
      setVerificationResult({
        is_valid: false,
        total_blocks: blocks.length,
        broken_at_index: null,
        message: err.message
      });
    } finally {
      setVerifying(false);
    }
  };

  const getEventBadge = (eventType: string) => {
    switch (eventType) {
      case 'GENESIS':
        return 'bg-[var(--tx-highlight)] text-[var(--tx-text)] border-[var(--tx-border)]';
      case 'ASSESSMENT_PRODUCED':
        return 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border-[var(--tx-border)]';
      case 'OFFICER_REVIEW_DECISION':
        return 'bg-[var(--tx-highlight)] text-[var(--tx-text)] border-[var(--tx-border)]';
      case 'SYNTHETIC_BENCHMARK_EVALUATION':
        return 'tx-badge-warning';
      default:
        return 'bg-[var(--tx-bg)] text-[var(--tx-text)] border-[var(--tx-border)]';
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard variant="glow-blue" className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)] flex items-center justify-center shrink-0">
              <Database className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-extrabold text-[var(--tx-text)] tracking-tight">
                  Cryptographic Audit Ledger
                </h2>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
                  {blocks.length} Blocks Sealed
                </span>
              </div>
              <p className="text-xs text-[var(--tx-muted)] mt-1 max-w-xl leading-relaxed">
                Immutable SHA-256 hash-chained block records ensuring non-repudiation and algorithmic
                transparency across all automated forensic assessments and human review officer decisions.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={loadChain}
              disabled={loading}
              className="px-4 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[var(--tx-cta)]' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleVerify}
              disabled={verifying}
              className="px-4 py-2 rounded-xl tx-btn-primary text-xs shadow-md flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{verifying ? 'Verifying Hashes...' : 'Verify Ledger Integrity'}</span>
            </button>
          </div>
        </div>

        {verificationResult && (
          <div
            className={`mt-4 p-4 rounded-xl border-2 text-xs flex items-center gap-3 ${
              verificationResult.is_valid
                ? 'bg-[var(--tx-highlight)] border-[var(--tx-border)] text-[var(--tx-text)]'
                : 'bg-[var(--tx-bg)] border-[var(--tx-cta)] text-[var(--tx-text)]'
            }`}
          >
            {verificationResult.is_valid ? (
              <CheckCircle2 className="w-5 h-5 text-[var(--tx-cta)] shrink-0" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-[var(--tx-cta)] shrink-0" />
            )}
            <div>
              <div className="font-bold text-sm">
                {verificationResult.is_valid
                  ? 'Cryptographic Ledger Integrity Confirmed'
                  : 'Ledger Verification Warning'}
              </div>
              <p className="mt-0.5">{verificationResult.message}</p>
            </div>
          </div>
        )}
      </GlassCard>

      <div className="space-y-4">
        {loading ? (
          <GlassCard className="p-12 text-center">
            <RefreshCw className="w-8 h-8 text-[var(--tx-cta)] animate-spin mx-auto mb-2" />
            <p className="text-xs text-[var(--tx-muted)]">Loading cryptographic block headers...</p>
          </GlassCard>
        ) : blocks.length === 0 ? (
          <GlassCard className="p-8 text-center text-xs text-[var(--tx-muted)]">
            No audit blocks found in ledger.
          </GlassCard>
        ) : (
          blocks.map((block) => (
            <GlassCard key={block.index} className="p-5 md:p-6 transition-all hover:border-[var(--tx-cta)]">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[var(--tx-border)]">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex items-center justify-center font-mono font-bold text-xs text-[var(--tx-cta)] shrink-0">
                    #{block.index}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${getEventBadge(block.event_type)}`}>
                      {block.event_type}
                    </span>
                    <code className="text-xs font-mono font-bold text-[var(--tx-text)] break-all">
                      {block.case_id}
                    </code>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--tx-muted)] shrink-0">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{block.iso_time}</span>
                  <span>•</span>
                  <span className="font-mono">Nonce: {block.nonce}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4 text-xs font-mono">
                <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                  <span className="text-[10px] text-[var(--tx-muted)] block mb-1">
                    Current Block Hash (SHA-256)
                  </span>
                  <span className="text-[var(--tx-cta)] font-bold break-all text-[11px]">{block.block_hash}</span>
                </div>

                <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                  <span className="text-[10px] text-[var(--tx-muted)] block mb-1">
                    Previous Chained Hash
                  </span>
                  <span className="text-[var(--tx-text)] break-all text-[11px]">{block.previous_hash}</span>
                </div>
              </div>

              {block.details && Object.keys(block.details).length > 0 && (
                <div className="mt-3 p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-xs text-[var(--tx-muted)]">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--tx-text)] block mb-1">
                    Event Metadata &amp; Parameters
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                    {Object.entries(block.details).map(([k, v]) => (
                      <div key={k} className="min-w-0 truncate">
                        <span>{k}: </span>
                        <strong className="text-[var(--tx-text)] font-mono">{String(v)}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </GlassCard>
          ))
        )}
      </div>
    </div>
  );
};
