import React, { useState, useEffect } from 'react';
import { fetchAuditChain, verifyAuditLedger } from '../api';
import { AuditBlock } from '../types';
import { ShieldCheck, ShieldAlert, RefreshCw, CheckCircle, Database } from './Icons';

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
        return { bg: '#312e81', text: '#a5b4fc' };
      case 'ASSESSMENT_PRODUCED':
        return { bg: '#0c4a6e', text: '#38bdf8' };
      case 'OFFICER_REVIEW_DECISION':
        return { bg: '#064e3b', text: '#34d399' };
      case 'SYNTHETIC_BENCHMARK_EVALUATION':
        return { bg: '#581c87', text: '#d8b4fe' };
      default:
        return { bg: '#1e293b', text: '#94a3b8' };
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header Banner */}
      <div
        style={{
          backgroundColor: '#1e293b',
          borderRadius: '16px',
          border: '1px solid #334155',
          padding: '20px 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Database size={20} color="#38bdf8" />
            <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#f8fafc', margin: 0 }}>
              Cryptographic Audit Ledger (SHA-256 Chained Blocks)
            </h2>
          </div>
          <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '4px', margin: 0 }}>
            Every AI assessment and human officer decision is sealed into a tamper-evident cryptographic chain to guarantee non-repudiation and algorithmic accountability.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={loadChain}
            style={{
              padding: '10px 14px',
              backgroundColor: '#0f172a',
              border: '1px solid #475569',
              borderRadius: '8px',
              color: '#cbd5e1',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '13px',
              fontWeight: 600
            }}
          >
            <RefreshCw size={15} /> Refresh
          </button>

          <button
            disabled={verifying}
            onClick={handleVerify}
            style={{
              padding: '10px 18px',
              backgroundColor: '#10b981',
              color: '#064e3b',
              fontWeight: 700,
              fontSize: '13px',
              border: 'none',
              borderRadius: '8px',
              cursor: verifying ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 12px 0 rgba(16, 185, 129, 0.3)'
            }}
          >
            <ShieldCheck size={16} />
            {verifying ? 'Verifying Hashes...' : 'Verify Cryptographic Integrity'}
          </button>
        </div>
      </div>

      {/* Verification Result Banner */}
      {verificationResult && (
        <div
          style={{
            padding: '14px 18px',
            borderRadius: '10px',
            backgroundColor: verificationResult.is_valid ? 'rgba(16, 185, 129, 0.15)' : 'rgba(244, 63, 94, 0.15)',
            border: `1px solid ${verificationResult.is_valid ? '#10b981' : '#f43f5e'}`,
            color: verificationResult.is_valid ? '#34d399' : '#f43f5e',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            fontSize: '13px',
            fontWeight: 600
          }}
        >
          {verificationResult.is_valid ? <CheckCircle size={20} /> : <ShieldAlert size={20} />}
          <div>
            <div>{verificationResult.message}</div>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px', fontWeight: 400 }}>
              Verified {verificationResult.total_blocks} chained blocks against genesis block.
            </div>
          </div>
        </div>
      )}

      {/* Blockchain Blocks List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {blocks.map((block) => {
          const badge = getEventBadge(block.event_type);

          return (
            <div
              key={block.index}
              style={{
                backgroundColor: '#1e293b',
                borderRadius: '12px',
                border: '1px solid #334155',
                padding: '16px 20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontSize: '15px', fontWeight: 800, color: '#f8fafc' }}>
                    Block #{block.index}
                  </span>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: '6px',
                      backgroundColor: badge.bg,
                      color: badge.text
                    }}
                  >
                    {block.event_type}
                  </span>
                  {block.case_id !== 'GENESIS' && (
                    <span style={{ fontSize: '12px', color: '#cbd5e1' }}>
                      Case: <strong style={{ color: '#38bdf8' }}>{block.case_id}</strong>
                    </span>
                  )}
                </div>

                <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                  {block.iso_time}
                </span>
              </div>

              {/* Hashes & Linkage */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '12px' }}>
                <div style={{ backgroundColor: '#0f172a', padding: '8px 12px', borderRadius: '6px', overflow: 'hidden' }}>
                  <span style={{ color: '#94a3b8', display: 'block', fontSize: '11px', marginBottom: '2px' }}>
                    Block Header Hash (SHA-256)
                  </span>
                  <code style={{ color: '#38bdf8', fontSize: '12px', wordBreak: 'break-all' }}>
                    {block.block_hash}
                  </code>
                </div>

                <div style={{ backgroundColor: '#0f172a', padding: '8px 12px', borderRadius: '6px', overflow: 'hidden' }}>
                  <span style={{ color: '#94a3b8', display: 'block', fontSize: '11px', marginBottom: '2px' }}>
                    Previous Block Hash Link
                  </span>
                  <code style={{ color: '#cbd5e1', fontSize: '12px', wordBreak: 'break-all' }}>
                    {block.previous_hash}
                  </code>
                </div>
              </div>

              {/* Block Details Payload */}
              <div style={{ backgroundColor: '#0f172a', padding: '8px 12px', borderRadius: '6px', fontSize: '11px', color: '#cbd5e1' }}>
                <span style={{ color: '#94a3b8' }}>Payload Hash: </span>
                <code style={{ color: '#94a3b8' }}>{block.payload_hash}</code>
                <span style={{ color: '#64748b', marginLeft: '12px' }}>• Nonce: {block.nonce}</span>
                {block.details && Object.keys(block.details).length > 0 && (
                  <div style={{ marginTop: '4px', color: '#cbd5e1' }}>
                    Details: {JSON.stringify(block.details)}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
