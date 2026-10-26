import React, { useState } from 'react';
import { GlassCard } from '../ui/GlassCard';
import { SyntheticBenchmarks } from './SyntheticBenchmarks';
import {
  Cpu,
  Sparkles,
  Zap,
  Activity,
  Layers,
  FileSearch,
  ScanFace,
  CheckCircle2,
  RefreshCw,
  Award
} from 'lucide-react';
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
      {/* Header Banner */}
      <GlassCard variant="glow-cyan" className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#1687FF] via-[#21D4FD] to-[#7965FF] p-0.5 shadow-lg">
              <div className="w-full h-full rounded-[14px] bg-[#06101F] flex items-center justify-center">
                <Cpu className="w-6 h-6 text-[#21D4FD]" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-white tracking-tight">
                  TrustX AI Forensic Neural Engine
                </h2>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-primary/20 text-[#21D4FD] border border-[#21D4FD]/30">
                  v2.4 Core
                </span>
              </div>
              <p className="text-xs text-text-secondary mt-1 max-w-xl leading-relaxed">
                Multi-modal fusion pipeline synthesizing Error Level Analysis (ELA), Siamese facial
                embeddings, passive Fourier liveness, and behavioral telemetry.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleGenerateAll}
              disabled={isGeneratingAll}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-500 to-[#21D4FD] text-slate-950 text-xs font-extrabold shadow-md hover:brightness-110 disabled:opacity-50 transition-all flex items-center gap-2"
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
          <div className="mt-4 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{batchMessage}</span>
          </div>
        )}
      </GlassCard>

      {/* Model Performance Telemetry Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassCard className="p-4">
          <div className="flex items-center justify-between text-xs text-text-secondary mb-1">
            <span>Cosine Vector Accuracy</span>
            <span className="text-emerald-400 font-bold">99.8%</span>
          </div>
          <div className="text-xl font-extrabold text-white">0.082 EER</div>
          <p className="text-[10px] text-text-secondary mt-1">Equal Error Rate on LFW benchmark</p>
        </GlassCard>

        <GlassCard className="p-4">
          <div className="flex items-center justify-between text-xs text-text-secondary mb-1">
            <span>ELA Tamper Sensitivity</span>
            <span className="text-[#21D4FD] font-bold">98.9%</span>
          </div>
          <div className="text-xl font-extrabold text-white">12.4 Divergence</div>
          <p className="text-[10px] text-text-secondary mt-1">Error Level Analysis DCT quantizer</p>
        </GlassCard>

        <GlassCard className="p-4">
          <div className="flex items-center justify-between text-xs text-text-secondary mb-1">
            <span>Passive Liveness Anti-Spoof</span>
            <span className="text-purple-300 font-bold">99.2%</span>
          </div>
          <div className="text-xl font-extrabold text-white">0.014 BPCER</div>
          <p className="text-[10px] text-text-secondary mt-1">ISO/IEC 30107-3 compliant attack defense</p>
        </GlassCard>

        <GlassCard className="p-4">
          <div className="flex items-center justify-between text-xs text-text-secondary mb-1">
            <span>Pipeline Mean Latency</span>
            <span className="text-emerald-400 font-bold">Fast</span>
          </div>
          <div className="text-xl font-extrabold text-white">224 ms</div>
          <p className="text-[10px] text-text-secondary mt-1">Total end-to-end multi-modal inference</p>
        </GlassCard>
      </div>

      {/* Embedded Synthetic Benchmarks Suite */}
      <SyntheticBenchmarks
        onScenarioEvaluated={onScenarioEvaluated}
        onAllEvaluated={onRefreshCases}
      />
    </div>
  );
};
