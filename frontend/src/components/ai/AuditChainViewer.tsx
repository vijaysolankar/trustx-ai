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
  Lock,
  ArrowRight,
  Hash,
  Clock,
  Layers,
  ChevronRight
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
        return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
      case 'ASSESSMENT_PRODUCED':
        return 'bg-primary/20 text-[#21D4FD] border-[#21D4FD]/30';
      case 'OFFICER_REVIEW_DECISION':
        return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
      case 'SYNTHETIC_BENCHMARK_EVALUATION':
        return 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30';
      default:
        return 'bg-slate-800 text-slate-300 border-slate-700';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <GlassCard variant="glow-blue" className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-primary via-[#21D4FD] to-emerald-400 p-0.5 shadow-lg">
              <div className="w-full h-full rounded-[14px] bg-[#06101F] flex items-center justify-center">
                <Database className="w-6 h-6 text-[#21D4FD]" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-white tracking-tight">
                  Cryptographic Audit Ledger
                </h2>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  {blocks.length} Blocks Sealed
                </span>
              </div>
              <p className="text-xs text-text-secondary mt-1 max-w-xl leading-relaxed">
                Immutable SHA-256 hash-chained block records ensuring non-repudiation and algorithmic
                transparency across all automated forensic assessments and human review officer decisions.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={loadChain}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl glass-card text-xs font-semibold text-text-secondary hover:text-white flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-primary' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              onClick={handleVerify}
              disabled={verifying}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-[#21D4FD] text-slate-950 font-extrabold text-xs shadow-md hover:brightness-110 flex items-center gap-2 disabled:opacity-50 transition-all"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{verifying ? 'Verifying Hashes...' : 'Verify Ledger Integrity'}</span>
            </button>
          </div>
        </div>

        {/* Verification Result Banner */}
        {verificationResult && (
          <div
            className={`mt-4 p-4 rounded-xl border text-xs flex items-center gap-3 ${
              verificationResult.is_valid
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
            }`}
          >
            {verificationResult.is_valid ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
            )}
            <div>
              <div className="font-bold text-sm">
                {verificationResult.is_valid
                  ? 'Cryptographic Ledger Integrity Confirmed'
                  : 'Ledger Verification Warning'}
              </div>
              <p className="mt-0.5 opacity-90">{verificationResult.message}</p>
            </div>
          </div>
        )}
      </GlassCard>

      {/* Block Explorer Timeline */}
      <div className="space-y-4">
        {loading ? (
          <GlassCard className="p-12 text-center">
            <RefreshCw className="w-8 h-8 text-primary animate-spin mx-auto mb-2" />
            <p className="text-xs text-text-secondary">Loading cryptographic block headers...</p>
          </GlassCard>
        ) : blocks.length === 0 ? (
          <GlassCard className="p-8 text-center text-xs text-text-secondary">
            No audit blocks found in ledger.
          </GlassCard>
        ) : (
          blocks.map((block) => (
            <GlassCard key={block.index} className="p-5 md:p-6 transition-all hover:border-[#21D4FD]/40">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-glass-border">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[#06101F] border border-glass-border flex items-center justify-center font-mono font-bold text-xs text-[#21D4FD]">
                    #{block.index}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${getEventBadge(block.event_type)}`}>
                        {block.event_type}
                      </span>
                      <code className="text-xs font-mono font-semibold text-text-primary">
                        {block.case_id}
                      </code>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-[11px] text-text-secondary">
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  <span>{block.iso_time}</span>
                  <span>•</span>
                  <span className="font-mono">Nonce: {block.nonce}</span>
                </div>
              </div>

              {/* Hashes and Verification Linkage */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4 text-xs font-mono">
                <div className="p-3 rounded-xl bg-[#06101F]/70 border border-glass-border">
                  <span className="text-[10px] text-text-secondary block mb-1">
                    Current Block Hash (SHA-256)
                  </span>
                  <span className="text-emerald-400 break-all text-[11px]">{block.block_hash}</span>
                </div>

                <div className="p-3 rounded-xl bg-[#06101F]/70 border border-glass-border">
                  <span className="text-[10px] text-text-secondary block mb-1">
                    Previous Chained Hash
                  </span>
                  <span className="text-cyan-300 break-all text-[11px]">{block.previous_hash}</span>
                </div>
              </div>

              {/* Block Details Payload */}
              {block.details && Object.keys(block.details).length > 0 && (
                <div className="mt-3 p-3 rounded-xl bg-[#06101F]/40 border border-glass-border/40 text-xs text-text-secondary">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Event Metadata & Parameters
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                    {Object.entries(block.details).map(([k, v]) => (
                      <div key={k} className="truncate">
                        <span className="text-text-secondary">{k}: </span>
                        <strong className="text-text-primary font-mono">{String(v)}</strong>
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
