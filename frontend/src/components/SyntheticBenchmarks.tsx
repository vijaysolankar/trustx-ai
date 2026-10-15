import React, { useState, useEffect } from 'react';
import { fetchSyntheticPersonas, runSyntheticScenario, generateAllScenarios } from '../api';
import { SyntheticPersona, CaseRecord, RiskTier } from '../types';
import { Play, Sparkles } from './Icons';

interface SyntheticBenchmarksProps {
  onScenarioEvaluated: (caseRecord: CaseRecord) => void;
  onAllEvaluated: () => void;
}

export const SyntheticBenchmarks: React.FC<SyntheticBenchmarksProps> = ({
  onScenarioEvaluated,
  onAllEvaluated
}) => {
  const [personas, setPersonas] = useState<SyntheticPersona[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [batchRunning, setBatchRunning] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  useEffect(() => {
    loadPersonas();
  }, []);

  const loadPersonas = async () => {
    setLoading(true);
    try {
      const data = await fetchSyntheticPersonas();
      setPersonas(data);
    } catch (err: any) {
      console.error('Failed to load synthetic personas:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRunSingle = async (personaId: string) => {
    setRunningId(personaId);
    setNotification(null);
    try {
      const caseRecord = await runSyntheticScenario(personaId);
      onScenarioEvaluated(caseRecord);
      setNotification(`Evaluated "${caseRecord.applicant_name}" → Trust Score: ${caseRecord.assessment.digital_trust_score}`);
    } catch (err: any) {
      setNotification(`Error: ${err.message}`);
    } finally {
      setRunningId(null);
    }
  };

  const handleRunBatch = async () => {
    setBatchRunning(true);
    setNotification(null);
    try {
      const res = await generateAllScenarios();
      onAllEvaluated();
      setNotification(res.message);
    } catch (err: any) {
      setNotification(`Batch error: ${err.message}`);
    } finally {
      setBatchRunning(false);
    }
  };

  const getTierBadge = (tier: RiskTier) => {
    switch (tier) {
      case 'LOW_RISK_FAST_TRACK':
        return { label: 'Low Risk', bg: '#064e3b', text: '#34d399' };
      case 'MODERATE_RISK_REVIEW':
        return { label: 'Moderate Risk', bg: '#0c4a6e', text: '#38bdf8' };
      case 'HIGH_RISK_FLAG':
        return { label: 'High Risk Flag', bg: '#78350f', text: '#fbbf24' };
      case 'CRITICAL_ANOMALY':
        return { label: 'Critical Anomaly', bg: '#881337', text: '#f43f5e' };
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>
        Loading synthetic benchmark personas...
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header & Batch Action */}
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
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#f8fafc', margin: '0 0 4px 0' }}>
            Academic Benchmark Scenarios (Viva Defense Suite)
          </h2>
          <p style={{ fontSize: '13px', color: '#94a3b8', margin: 0 }}>
            Standardized, repeatable test cases generated with synthetic data (Zero PII). Run individual scenarios or execute the complete suite.
          </p>
        </div>

        <button
          disabled={batchRunning}
          onClick={handleRunBatch}
          style={{
            padding: '10px 18px',
            backgroundColor: '#8b5cf6',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '13px',
            border: 'none',
            borderRadius: '8px',
            cursor: batchRunning ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: '0 4px 12px 0 rgba(139, 92, 246, 0.3)'
          }}
        >
          <Sparkles size={16} />
          {batchRunning ? 'Running Benchmark Suite...' : 'Run All 4 Scenarios (Viva Demo)'}
        </button>
      </div>

      {notification && (
        <div style={{ padding: '12px 16px', backgroundColor: '#0f172a', border: '1px solid #38bdf8', borderRadius: '8px', color: '#38bdf8', fontSize: '13px' }}>
          {notification}
        </div>
      )}

      {/* Persona Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '20px' }}>
        {personas.map((persona) => {
          const tier = getTierBadge(persona.intended_risk_tier);
          const isRunning = runningId === persona.persona_id;

          return (
            <div
              key={persona.persona_id}
              style={{
                backgroundColor: '#1e293b',
                borderRadius: '14px',
                border: '1px solid #334155',
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                  <div>
                    <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#f8fafc', margin: '0 0 4px 0' }}>
                      {persona.name}
                    </h3>
                    <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                      Credential: <strong style={{ color: '#cbd5e1' }}>{persona.doc_type}</strong>
                    </div>
                  </div>

                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: '6px',
                      backgroundColor: tier.bg,
                      color: tier.text
                    }}
                  >
                    {tier.label}
                  </span>
                </div>

                <div style={{ fontSize: '14px', fontWeight: 600, color: '#38bdf8', marginBottom: '6px' }}>
                  {persona.scenario_title}
                </div>

                <p style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: '1.5', marginBottom: '14px' }}>
                  {persona.scenario_description}
                </p>

                <div style={{ backgroundColor: '#0f172a', padding: '10px 12px', borderRadius: '8px', marginBottom: '16px' }}>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', marginBottom: '4px' }}>
                    Expected Forensic Findings
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '14px', fontSize: '11px', color: '#94a3b8', lineHeight: '1.4' }}>
                    {persona.expected_findings.map((finding, idx) => (
                      <li key={idx}>{finding}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <button
                disabled={isRunning || batchRunning}
                onClick={() => handleRunSingle(persona.persona_id)}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  backgroundColor: isRunning ? '#334155' : '#0284c7',
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: '13px',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: isRunning ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px'
                }}
              >
                <Play size={15} />
                {isRunning ? 'Evaluating Specimen...' : 'Run & Inspect Scenario'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
