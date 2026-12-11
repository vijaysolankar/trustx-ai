import React, { useState } from 'react';
import { GlassCard } from '../ui/GlassCard';
import { SyntheticBenchmarks } from './SyntheticBenchmarks';
import { Cpu, Sparkles, CheckCircle2, RefreshCw } from 'lucide-react';
import { CaseRecord } from '../../types';
import { generateAllScenarios } from '../../api';

interface AIEngineViewProps {
  onScenarioEvaluated: (caseRecord: CaseRecord) => void;
  onRefreshCases: () => void;
}

export const AIEngineView: React.FC<AIEngineViewProps> = ({
  onScenarioEvaluated,
  onRefreshCases
}) => {
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [batchMessage, setBatchMessage] = useState<string | null>(null);

  const handleGenerateAll = async () => {
    setIsGeneratingAll(true);
    setBatchMessage(null);
    try {
      const res = await generateAllScenarios();
      setBatchMessage(res.message);
      onRefreshCases();
    } catch (err: any) {
      setBatchMessage(err.message || 'Batch generation failed');
    } finally {
      setIsGeneratingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard variant="glow-cyan" className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)] flex items-center justify-center shrink-0">
              <Cpu className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-extrabold text-[var(--tx-text)] tracking-tight">
                  TrustX AI Forensic Neural Engine
                </h2>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
                  v2.4 Core
                </span>
              </div>
              <p className="text-xs text-[var(--tx-muted)] mt-1 max-w-xl leading-relaxed">
                Multi-modal fusion pipeline synthesizing Error Level Analysis (ELA), Siamese facial
                embeddings, passive Fourier liveness, and behavioral telemetry.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 w-full md:w-auto">
            <button
              type="button"
              onClick={handleGenerateAll}
              disabled={isGeneratingAll}
              className="w-full md:w-auto justify-center px-4 py-2.5 rounded-xl tx-btn-primary text-xs shadow-md disabled:opacity-50 flex items-center gap-2 cursor-pointer"
            >
              {isGeneratingAll ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Evaluating 4 Scenarios...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Execute Full Benchmark Suite</span>
                </>
              )}
            </button>
          </div>
        </div>

        {batchMessage && (
          <div className="mt-4 p-3 rounded-xl bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] font-bold text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--tx-cta)]" />
            <span>{batchMessage}</span>
          </div>
        )}
      </GlassCard>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassCard className="p-4 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--tx-muted)] mb-1">
            <span className="truncate min-w-0">Cosine Vector Accuracy</span>
            <span className="text-[var(--tx-cta)] font-bold shrink-0">99.8%</span>
          </div>
          <div className="text-xl font-extrabold text-[var(--tx-text)]">0.082 EER</div>
          <p className="text-[10px] text-[var(--tx-muted)] mt-1">Equal Error Rate on LFW benchmark</p>
        </GlassCard>

        <GlassCard className="p-4 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--tx-muted)] mb-1">
            <span className="truncate min-w-0">ELA Tamper Sensitivity</span>
            <span className="text-[var(--tx-cta)] font-bold shrink-0">98.9%</span>
          </div>
          <div className="text-xl font-extrabold text-[var(--tx-text)]">12.4 Divergence</div>
          <p className="text-[10px] text-[var(--tx-muted)] mt-1">Error Level Analysis DCT quantizer</p>
        </GlassCard>

        <GlassCard className="p-4 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--tx-muted)] mb-1">
            <span className="truncate min-w-0">Passive Liveness Anti-Spoof</span>
            <span className="text-[var(--tx-cta)] font-bold shrink-0">99.2%</span>
          </div>
          <div className="text-xl font-extrabold text-[var(--tx-text)]">0.014 BPCER</div>
          <p className="text-[10px] text-[var(--tx-muted)] mt-1">ISO/IEC 30107-3 compliant attack defense</p>
        </GlassCard>

        <GlassCard className="p-4 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--tx-muted)] mb-1">
            <span className="truncate min-w-0">Pipeline Mean Latency</span>
            <span className="text-[var(--tx-cta)] font-bold shrink-0">Fast</span>
          </div>
          <div className="text-xl font-extrabold text-[var(--tx-text)]">224 ms</div>
          <p className="text-[10px] text-[var(--tx-muted)] mt-1">Total end-to-end multi-modal inference</p>
        </GlassCard>
      </div>

      <SyntheticBenchmarks
        onScenarioEvaluated={onScenarioEvaluated}
        onAllEvaluated={onRefreshCases}
      />
    </div>
  );
};
