import React, { useState, useEffect } from 'react';
import { fetchSyntheticPersonas, runSyntheticScenario, generateAllScenarios } from '../../api';
import { SyntheticPersona, CaseRecord, RiskTier } from '../../types';
import { GlassCard } from '../ui/GlassCard';
import { TierBadge } from '../ui/StatusBadge';
import {
  Play,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  FileText,
  User,
  ShieldAlert,
  ArrowRight
} from 'lucide-react';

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

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-white tracking-tight flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-400" />
            Preset Academic Benchmark Scenarios
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            Evaluate forensic attack scenarios (Authentic ID, Tampered ELA, Screen Replay, Synthetic Fraud)
          </p>
        </div>

        <button
          onClick={handleRunBatch}
          disabled={batchRunning}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-primary to-[#21D4FD] text-slate-950 font-bold text-xs shadow-md hover:brightness-110 disabled:opacity-50 transition-all flex items-center gap-2 self-start sm:self-auto"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>{batchRunning ? 'Running Scenarios...' : 'Run All 4 Scenarios'}</span>
        </button>
      </div>

      {notification && (
        <div className="p-3 rounded-xl bg-[#21D4FD]/15 border border-[#21D4FD]/30 text-[#21D4FD] text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {loading ? (
        <GlassCard className="p-8 text-center text-xs text-text-secondary">
          <RefreshCw className="w-6 h-6 text-primary animate-spin mx-auto mb-2" />
          Loading benchmark scenarios...
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {personas.map((persona) => {
            const isRunning = runningId === persona.persona_id;

            return (
              <GlassCard key={persona.persona_id} className="p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <h4 className="text-sm font-bold text-white leading-tight">
                        {persona.scenario_title}
                      </h4>
                      <p className="text-xs text-[#21D4FD] font-semibold mt-0.5">
                        {persona.name} • {persona.doc_type}
                      </p>
                    </div>

                    <TierBadge tier={persona.intended_risk_tier} size="sm" />
                  </div>

                  <p className="text-xs text-text-secondary mt-2 leading-relaxed">
                    {persona.scenario_description}
                  </p>

                  <div className="mt-3 p-3 rounded-xl bg-[#06101F]/70 border border-glass-border space-y-1.5 text-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Target Forensics Signatures
                    </span>
                    <ul className="space-y-1 text-[11px] text-text-secondary">
                      {persona.expected_findings.map((f, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-[#21D4FD]">•</span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-glass-border/40 flex items-center justify-between">
                  <span className="text-[10px] text-text-secondary font-mono">
                    ID: {persona.persona_id}
                  </span>

                  <button
                    onClick={() => handleRunSingle(persona.persona_id)}
                    disabled={isRunning || batchRunning}
                    className="px-4 py-1.5 rounded-xl bg-primary/20 text-[#21D4FD] hover:bg-primary hover:text-white border border-[#21D4FD]/30 transition-all text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isRunning ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Evaluating...</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Run Scenario</span>
                      </>
                    )}
                  </button>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
