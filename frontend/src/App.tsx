import React, { useState, useEffect } from 'react';
import {
  fetchHealth,
  fetchConfig,
  fetchCases,
  submitCaseDecision
} from './api';
import { CaseRecord, HealthInfo, ReviewAction, RiskTier } from './types';
import { CaseDetailModal } from './components/CaseDetailModal';
import { AssessmentLab } from './components/AssessmentLab';
import { SyntheticBenchmarks } from './components/SyntheticBenchmarks';
import { AuditChainViewer } from './components/AuditChainViewer';
import {
  ShieldCheck,
  ShieldAlert,
  FileCheck2,
  Users,
  Activity,
  Sparkles,
  Database,
  Sliders,
  RefreshCw,
  Search,
  CheckCircle,
  Clock,
  ExternalLink
} from './components/Icons';

export function App() {
  const [activeNav, setActiveNav] = useState<'cases' | 'lab' | 'benchmarks' | 'audit' | 'policies'>('cases');
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [selectedCase, setSelectedCase] = useState<CaseRecord | null>(null);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [config, setConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [filterRiskTier, setFilterRiskTier] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [h, c, cs] = await Promise.all([
        fetchHealth().catch(() => null),
        fetchConfig().catch(() => null),
        fetchCases().catch(() => [])
      ]);
      setHealth(h);
      setConfig(c);
      setCases(cs);
    } catch (err) {
      console.error('Initial data error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshCases = async () => {
    try {
      const cs = await fetchCases(filterStatus || undefined, filterRiskTier || undefined);
      setCases(cs);
      const h = await fetchHealth();
      setHealth(h);
    } catch (err) {
      console.error('Refresh error:', err);
    }
  };

  const handleSubmitDecision = async (
    caseId: string,
    decision: ReviewAction,
    reviewerId: string,
    reviewerNotes: string
  ) => {
    const updated = await submitCaseDecision(caseId, decision, reviewerId, reviewerNotes);
    setSelectedCase(updated);
    setCases((prev) => prev.map((c) => (c.case_id === caseId ? updated : c)));
    const h = await fetchHealth();
    setHealth(h);
  };

  const getTierBadge = (tier: RiskTier) => {
    switch (tier) {
      case 'LOW_RISK_FAST_TRACK':
        return { label: 'Low Risk', bg: 'rgba(16, 185, 129, 0.15)', text: '#10b981', border: '#10b981' };
      case 'MODERATE_RISK_REVIEW':
        return { label: 'Moderate Risk', bg: 'rgba(56, 189, 248, 0.15)', text: '#38bdf8', border: '#38bdf8' };
      case 'HIGH_RISK_FLAG':
        return { label: 'High Risk', bg: 'rgba(251, 191, 36, 0.15)', text: '#fbbf24', border: '#fbbf24' };
      case 'CRITICAL_ANOMALY':
        return { label: 'Critical Anomaly', bg: 'rgba(244, 63, 94, 0.15)', text: '#f43f5e', border: '#f43f5e' };
    }
  };

  const getStatusBadge = (status: ReviewAction) => {
    switch (status) {
      case 'APPROVED':
        return { label: 'Approved', bg: '#064e3b', text: '#34d399' };
      case 'REJECTED':
        return { label: 'Rejected', bg: '#881337', text: '#f43f5e' };
      case 'ESCALATED':
        return { label: 'Escalated', bg: '#78350f', text: '#fbbf24' };
      default:
        return { label: 'Pending', bg: '#1e293b', text: '#94a3b8' };
    }
  };

  // Metrics summary counts
  const totalCount = cases.length;
  const pendingCount = cases.filter((c) => c.status === 'PENDING').length;
  const approvedCount = cases.filter((c) => c.status === 'APPROVED').length;
  const criticalCount = cases.filter((c) => c.assessment.risk_tier === 'CRITICAL_ANOMALY').length;

  const filteredCases = cases.filter((c) => {
    if (filterStatus && c.status !== filterStatus) return false;
    if (filterRiskTier && c.assessment.risk_tier !== filterRiskTier) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchName = c.applicant_name.toLowerCase().includes(q);
      const matchId = c.case_id.toLowerCase().includes(q);
      const matchDoc = c.credential_type.toLowerCase().includes(q);
      if (!matchName && !matchId && !matchDoc) return false;
    }
    return true;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', backgroundColor: '#090d16' }}>
      
      {/* Top Application Header */}
      <header
        style={{
          borderBottom: '1px solid #1f293d',
          backgroundColor: '#0f172a',
          padding: '14px 32px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          position: 'sticky',
          top: 0,
          zIndex: 40
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #0284c7 0%, #6366f1 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(2, 132, 199, 0.4)'
            }}
          >
            <ShieldCheck size={22} color="#ffffff" />
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h1 style={{ fontSize: '18px', fontWeight: 800, margin: 0, color: '#f8fafc', letterSpacing: '-0.3px' }}>
                TrustX AI
              </h1>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: '6px',
                  backgroundColor: 'rgba(99, 102, 241, 0.2)',
                  color: '#a5b4fc',
                  border: '1px solid rgba(99, 102, 241, 0.4)'
                }}
              >
                Academic Prototype 2026
              </span>
            </div>
            <p style={{ fontSize: '11px', color: '#94a3b8', margin: '2px 0 0 0' }}>
              Multi-Modal Digital Trust & Identity Verification System
            </p>
          </div>
        </div>

        {/* System Telemetry Badges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              padding: '4px 10px',
              borderRadius: '20px',
              backgroundColor: '#1e293b',
              border: '1px solid #334155'
            }}
          >
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: health?.status === 'healthy' ? '#10b981' : '#f59e0b'
              }}
            />
            <span style={{ color: '#cbd5e1' }}>System Status: <strong>{health?.status || 'Online'}</strong></span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              padding: '4px 10px',
              borderRadius: '20px',
              backgroundColor: '#1e293b',
              border: '1px solid #334155'
            }}
          >
            <Database size={13} color="#38bdf8" />
            <span style={{ color: '#cbd5e1' }}>Audit Blocks: <strong style={{ color: '#38bdf8' }}>{health?.audit_blocks_count ?? 1}</strong></span>
          </div>
        </div>
      </header>

      {/* Navigation Sub-Header */}
      <nav
        style={{
          borderBottom: '1px solid #1f293d',
          backgroundColor: '#0c1222',
          padding: '0 32px',
          display: 'flex',
          gap: '8px'
        }}
      >
        <button
          onClick={() => setActiveNav('cases')}
          style={{
            padding: '14px 18px',
            backgroundColor: 'transparent',
            border: 'none',
            borderBottom: activeNav === 'cases' ? '2px solid #38bdf8' : '2px solid transparent',
            color: activeNav === 'cases' ? '#38bdf8' : '#94a3b8',
            fontSize: '13px',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <FileCheck2 size={16} /> Verification Queue ({cases.length})
        </button>

        <button
          onClick={() => setActiveNav('lab')}
          style={{
            padding: '14px 18px',
            backgroundColor: 'transparent',
            border: 'none',
            borderBottom: activeNav === 'lab' ? '2px solid #38bdf8' : '2px solid transparent',
            color: activeNav === 'lab' ? '#38bdf8' : '#94a3b8',
            fontSize: '13px',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <Activity size={16} /> Assessment Lab
        </button>

        <button
          onClick={() => setActiveNav('benchmarks')}
          style={{
            padding: '14px 18px',
            backgroundColor: 'transparent',
            border: 'none',
            borderBottom: activeNav === 'benchmarks' ? '2px solid #38bdf8' : '2px solid transparent',
            color: activeNav === 'benchmarks' ? '#38bdf8' : '#94a3b8',
            fontSize: '13px',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <Sparkles size={16} /> Viva Benchmarks
        </button>

        <button
          onClick={() => setActiveNav('audit')}
          style={{
            padding: '14px 18px',
            backgroundColor: 'transparent',
            border: 'none',
            borderBottom: activeNav === 'audit' ? '2px solid #38bdf8' : '2px solid transparent',
            color: activeNav === 'audit' ? '#38bdf8' : '#94a3b8',
            fontSize: '13px',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <Database size={16} /> Audit Ledger
        </button>

        <button
          onClick={() => setActiveNav('policies')}
          style={{
            padding: '14px 18px',
            backgroundColor: 'transparent',
            border: 'none',
            borderBottom: activeNav === 'policies' ? '2px solid #38bdf8' : '2px solid transparent',
            color: activeNav === 'policies' ? '#38bdf8' : '#94a3b8',
            fontSize: '13px',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <Sliders size={16} /> System Calibration
        </button>
      </nav>

      {/* Main Content Area */}
      <main style={{ flex: 1, padding: '28px 32px', maxWidth: '1440px', width: '100%', margin: '0 auto' }}>
        
        {/* VIEW 1: CASE QUEUE */}
        {activeNav === 'cases' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            
            {/* Top Metric Summary Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
              <div style={{ backgroundColor: '#111827', padding: '18px', borderRadius: '12px', border: '1px solid #1f293d' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '13px', color: '#94a3b8', fontWeight: 600 }}>Total Cases</span>
                  <Users size={18} color="#38bdf8" />
                </div>
                <div style={{ fontSize: '26px', fontWeight: 800, color: '#f8fafc', marginTop: '8px' }}>
                  {totalCount}
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                  Registered verification transactions
                </div>
              </div>

              <div style={{ backgroundColor: '#111827', padding: '18px', borderRadius: '12px', border: '1px solid #1f293d' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '13px', color: '#94a3b8', fontWeight: 600 }}>Pending Review</span>
                  <Clock size={18} color="#fbbf24" />
                </div>
                <div style={{ fontSize: '26px', fontWeight: 800, color: '#fbbf24', marginTop: '8px' }}>
                  {pendingCount}
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                  Awaiting qualified officer oversight
                </div>
              </div>

              <div style={{ backgroundColor: '#111827', padding: '18px', borderRadius: '12px', border: '1px solid #1f293d' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '13px', color: '#94a3b8', fontWeight: 600 }}>Approved</span>
                  <CheckCircle size={18} color="#10b981" />
                </div>
                <div style={{ fontSize: '26px', fontWeight: 800, color: '#10b981', marginTop: '8px' }}>
                  {approvedCount}
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                  Verified & authorized credentials
                </div>
              </div>

              <div style={{ backgroundColor: '#111827', padding: '18px', borderRadius: '12px', border: '1px solid #1f293d' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '13px', color: '#94a3b8', fontWeight: 600 }}>Critical Anomalies</span>
                  <ShieldAlert size={18} color="#f43f5e" />
                </div>
                <div style={{ fontSize: '26px', fontWeight: 800, color: '#f43f5e', marginTop: '8px' }}>
                  {criticalCount}
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                  Spoofs / synthetic fraud rings
                </div>
              </div>
            </div>

            {/* Filter and Action Bar */}
            <div
              style={{
                backgroundColor: '#111827',
                padding: '14px 18px',
                borderRadius: '12px',
                border: '1px solid #1f293d',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '16px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                <div style={{ position: 'relative', flex: 1, maxWidth: '340px' }}>
                  <Search size={16} color="#64748b" style={{ position: 'absolute', left: '12px', top: '10px' }} />
                  <input
                    type="text"
                    placeholder="Search applicant name, case ID, credential..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px 8px 36px',
                      backgroundColor: '#090d16',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '13px'
                    }}
                  />
                </div>

                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    backgroundColor: '#090d16',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13px'
                  }}
                >
                  <option value="">All Review Statuses</option>
                  <option value="PENDING">Pending</option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                  <option value="ESCALATED">Escalated</option>
                </select>

                <select
                  value={filterRiskTier}
                  onChange={(e) => setFilterRiskTier(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    backgroundColor: '#090d16',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13px'
                  }}
                >
                  <option value="">All Risk Tiers</option>
                  <option value="LOW_RISK_FAST_TRACK">Low Risk (Fast Track)</option>
                  <option value="MODERATE_RISK_REVIEW">Moderate Risk (Review)</option>
                  <option value="HIGH_RISK_FLAG">High Risk (Flag)</option>
                  <option value="CRITICAL_ANOMALY">Critical Anomaly</option>
                </select>
              </div>

              <button
                onClick={handleRefreshCases}
                style={{
                  padding: '8px 14px',
                  backgroundColor: '#1e293b',
                  border: '1px solid #334155',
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
                <RefreshCw size={14} /> Refresh
              </button>
            </div>

            {/* Cases Table */}
            <div
              style={{
                backgroundColor: '#111827',
                borderRadius: '14px',
                border: '1px solid #1f293d',
                overflow: 'hidden'
              }}
            >
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#0c1222', borderBottom: '1px solid #1f293d', color: '#94a3b8' }}>
                    <th style={{ padding: '14px 20px', fontWeight: 600 }}>APPLICANT & CREDENTIAL</th>
                    <th style={{ padding: '14px 20px', fontWeight: 600 }}>TRUST SCORE & 95% CI</th>
                    <th style={{ padding: '14px 20px', fontWeight: 600 }}>RISK TIER</th>
                    <th style={{ padding: '14px 20px', fontWeight: 600 }}>STATUS</th>
                    <th style={{ padding: '14px 20px', fontWeight: 600 }}>EVALUATION TIMESTAMP</th>
                    <th style={{ padding: '14px 20px', fontWeight: 600, textAlign: 'right' }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCases.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
                        No verification cases match your current filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredCases.map((caseItem) => {
                      const tier = getTierBadge(caseItem.assessment.risk_tier);
                      const status = getStatusBadge(caseItem.status);
                      const score = caseItem.assessment.digital_trust_score;
                      const ci = caseItem.assessment.confidence_interval;

                      return (
                        <tr
                          key={caseItem.case_id}
                          style={{
                            borderBottom: '1px solid #1a2234',
                            cursor: 'pointer'
                          }}
                          onClick={() => setSelectedCase(caseItem)}
                        >
                          <td style={{ padding: '14px 20px' }}>
                            <div style={{ fontWeight: 700, color: '#f8fafc', fontSize: '14px' }}>
                              {caseItem.applicant_name}
                            </div>
                            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
                              {caseItem.credential_type} • <code style={{ color: '#64748b' }}>{caseItem.case_id}</code>
                            </div>
                          </td>

                          <td style={{ padding: '14px 20px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontSize: '16px', fontWeight: 800, color: tier.text }}>
                                {score.toFixed(1)}
                              </span>
                              <span style={{ fontSize: '11px', color: '#64748b' }}>/ 100</span>
                            </div>
                            <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                              CI: [{ci.ci_lower}, {ci.ci_upper}]
                            </div>
                          </td>

                          <td style={{ padding: '14px 20px' }}>
                            <span
                              style={{
                                fontSize: '11px',
                                fontWeight: 700,
                                padding: '3px 8px',
                                borderRadius: '6px',
                                backgroundColor: tier.bg,
                                color: tier.text,
                                border: `1px solid ${tier.border}`
                              }}
                            >
                              {tier.label}
                            </span>
                          </td>

                          <td style={{ padding: '14px 20px' }}>
                            <span
                              style={{
                                fontSize: '11px',
                                fontWeight: 700,
                                padding: '3px 8px',
                                borderRadius: '6px',
                                backgroundColor: status.bg,
                                color: status.text
                              }}
                            >
                              {status.label}
                            </span>
                          </td>

                          <td style={{ padding: '14px 20px', color: '#94a3b8', fontSize: '12px' }}>
                            {caseItem.created_at}
                          </td>

                          <td style={{ padding: '14px 20px', textAlign: 'right' }}>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedCase(caseItem);
                              }}
                              style={{
                                padding: '6px 12px',
                                borderRadius: '6px',
                                backgroundColor: '#1e293b',
                                border: '1px solid #334155',
                                color: '#38bdf8',
                                fontSize: '12px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px'
                              }}
                            >
                              Inspect Forensics <ExternalLink size={12} />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

          </div>
        )}

        {/* VIEW 2: ASSESSMENT LAB */}
        {activeNav === 'lab' && (
          <AssessmentLab
            onAssessmentCompleted={(newCase) => {
              setCases((prev) => [newCase, ...prev]);
              setSelectedCase(newCase);
            }}
          />
        )}

        {/* VIEW 3: SYNTHETIC BENCHMARKS */}
        {activeNav === 'benchmarks' && (
          <SyntheticBenchmarks
            onScenarioEvaluated={(caseRecord) => {
              setCases((prev) => [caseRecord, ...prev]);
              setSelectedCase(caseRecord);
            }}
            onAllEvaluated={handleRefreshCases}
          />
        )}

        {/* VIEW 4: AUDIT LEDGER */}
        {activeNav === 'audit' && <AuditChainViewer />}

        {/* VIEW 5: CALIBRATION & POLICIES */}
        {activeNav === 'policies' && config && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            {/* Multi-Modal Weights */}
            <div style={{ backgroundColor: '#111827', borderRadius: '14px', border: '1px solid #1f293d', padding: '24px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#f8fafc', margin: '0 0 12px 0' }}>
                Multi-Modal Fusion Weights (Σ = 1.00)
              </h3>
              <p style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '20px' }}>
                Calibrated weights determining point deduction impacts across the four primary forensic inspection vectors.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px' }}>
                    <span style={{ color: '#f8fafc', fontWeight: 600 }}>Document Forensics (w_doc)</span>
                    <strong style={{ color: '#38bdf8' }}>{config.weights.document_forensics * 100}%</strong>
                  </div>
                  <div style={{ width: '100%', height: '8px', backgroundColor: '#090d16', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${config.weights.document_forensics * 100}%`, height: '100%', backgroundColor: '#38bdf8' }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px' }}>
                    <span style={{ color: '#f8fafc', fontWeight: 600 }}>Biometric Liveness (w_bio)</span>
                    <strong style={{ color: '#38bdf8' }}>{config.weights.biometric_liveness * 100}%</strong>
                  </div>
                  <div style={{ width: '100%', height: '8px', backgroundColor: '#090d16', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${config.weights.biometric_liveness * 100}%`, height: '100%', backgroundColor: '#38bdf8' }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px' }}>
                    <span style={{ color: '#f8fafc', fontWeight: 600 }}>Contextual & Behavioral (w_ctx)</span>
                    <strong style={{ color: '#38bdf8' }}>{config.weights.contextual_behavior * 100}%</strong>
                  </div>
                  <div style={{ width: '100%', height: '8px', backgroundColor: '#090d16', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${config.weights.contextual_behavior * 100}%`, height: '100%', backgroundColor: '#38bdf8' }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px' }}>
                    <span style={{ color: '#f8fafc', fontWeight: 600 }}>Metadata Integrity (w_meta)</span>
                    <strong style={{ color: '#38bdf8' }}>{config.weights.metadata_integrity * 100}%</strong>
                  </div>
                  <div style={{ width: '100%', height: '8px', backgroundColor: '#090d16', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${config.weights.metadata_integrity * 100}%`, height: '100%', backgroundColor: '#38bdf8' }} />
                  </div>
                </div>
              </div>
            </div>

            {/* Decision Thresholds & HITL */}
            <div style={{ backgroundColor: '#111827', borderRadius: '14px', border: '1px solid #1f293d', padding: '24px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#f8fafc', margin: '0 0 12px 0' }}>
                Ethical Human-in-the-Loop (HITL) Policies
              </h3>
              <p style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '20px' }}>
                Safety thresholds conforming to IEEE P2863 Standards for Organizational Governance of AI Systems.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
                <div style={{ padding: '10px 14px', backgroundColor: '#090d16', borderRadius: '8px', display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94a3b8' }}>Low Risk Fast Track Threshold:</span>
                  <strong style={{ color: '#10b981' }}>≥ {config.thresholds.low_risk_fast_track} pts</strong>
                </div>
                <div style={{ padding: '10px 14px', backgroundColor: '#090d16', borderRadius: '8px', display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94a3b8' }}>Moderate Risk Review Threshold:</span>
                  <strong style={{ color: '#38bdf8' }}>≥ {config.thresholds.moderate_risk_review} pts</strong>
                </div>
                <div style={{ padding: '10px 14px', backgroundColor: '#090d16', borderRadius: '8px', display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94a3b8' }}>High Risk Flag Threshold:</span>
                  <strong style={{ color: '#fbbf24' }}>≥ {config.thresholds.high_risk_flag} pts</strong>
                </div>
                <div style={{ padding: '10px 14px', backgroundColor: '#090d16', borderRadius: '8px', display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94a3b8' }}>Critical Anomaly Threshold:</span>
                  <strong style={{ color: '#f43f5e' }}>&lt; {config.thresholds.high_risk_flag} pts</strong>
                </div>
                <div style={{ padding: '10px 14px', backgroundColor: '#090d16', borderRadius: '8px', display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94a3b8' }}>Automated Rejection Allowed:</span>
                  <strong style={{ color: config.hitl_policy.allow_automated_rejection ? '#f43f5e' : '#10b981' }}>
                    {config.hitl_policy.allow_automated_rejection ? 'Enabled' : 'Strictly Disabled'}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Case Detail Modal */}
      {selectedCase && (
        <CaseDetailModal
          caseRecord={selectedCase}
          onClose={() => setSelectedCase(null)}
          onSubmitDecision={handleSubmitDecision}
        />
      )}

    </div>
  );
}

export default App;
