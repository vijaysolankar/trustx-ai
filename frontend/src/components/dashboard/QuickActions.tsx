import React from 'react';
import { GlassCard } from '../ui/GlassCard';
import { ShieldPlus, Award, UploadCloud, Sparkles, ArrowRight } from 'lucide-react';

interface QuickActionsProps {
  onStartVerification: () => void;
  onOpenDigiLocker: () => void;
  onUploadEvidence: () => void;
  onRunBenchmark: () => void;
}

export const QuickActions: React.FC<QuickActionsProps> = ({
  onStartVerification,
  onOpenDigiLocker,
  onUploadEvidence,
  onRunBenchmark
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* 1. Start New Verification */}
      <div
        onClick={onStartVerification}
        className="group relative overflow-hidden rounded-2xl p-5 cursor-pointer transition-all duration-300 bg-gradient-to-br from-[#1687FF]/25 via-[rgba(20,48,82,0.6)] to-[rgba(10,25,48,0.7)] border border-primary/40 hover:border-[#21D4FD] shadow-[0_8px_32px_0_rgba(22,135,255,0.2)] hover:shadow-[0_12px_40px_0_rgba(33,212,253,0.3)] hover:-translate-y-1"
      >
        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-2xl group-hover:bg-[#21D4FD]/30 transition-all pointer-events-none" />

        <div className="relative z-10 flex items-start justify-between">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-primary to-[#21D4FD] p-0.5 shadow-md group-hover:scale-105 transition-transform">
            <div className="w-full h-full rounded-[10px] bg-[#06101F] flex items-center justify-center">
              <ShieldPlus className="w-6 h-6 text-[#21D4FD]" />
            </div>
          </div>
          <span className="p-2 rounded-xl bg-primary/20 text-[#21D4FD] group-hover:bg-primary group-hover:text-white transition-all">
            <ArrowRight className="w-4 h-4" />
          </span>
        </div>

        <div className="relative z-10 mt-4">
          <h4 className="text-base font-extrabold text-white tracking-tight group-hover:text-[#21D4FD] transition-colors">
            Start New Verification
          </h4>
          <p className="text-xs text-text-secondary mt-1 leading-relaxed">
            Upload identity document and biometric portrait for end-to-end multi-modal forensic inspection.
          </p>
        </div>

        <div className="relative z-10 mt-4 flex items-center gap-2 text-[11px] font-semibold text-[#21D4FD]">
          <span>Launch Intake Pipeline</span>
          <span className="w-1.5 h-1.5 rounded-full bg-[#21D4FD] animate-pulse" />
        </div>
      </div>

      {/* 2. DigiLocker Verification */}
      <div
        onClick={onOpenDigiLocker}
        className="group relative overflow-hidden rounded-2xl p-5 cursor-pointer transition-all duration-300 bg-gradient-to-br from-[#21D4FD]/20 via-[rgba(20,48,82,0.6)] to-[rgba(10,25,48,0.7)] border border-[#21D4FD]/40 hover:border-emerald-400 shadow-[0_8px_32px_0_rgba(33,212,253,0.15)] hover:shadow-[0_12px_40px_0_rgba(24,214,160,0.25)] hover:-translate-y-1"
      >
        <div className="absolute top-0 right-0 w-32 h-32 bg-[#21D4FD]/20 rounded-full blur-2xl group-hover:bg-emerald-400/25 transition-all pointer-events-none" />

        <div className="relative z-10 flex items-start justify-between">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-[#21D4FD] to-emerald-400 p-0.5 shadow-md group-hover:scale-105 transition-transform">
            <div className="w-full h-full rounded-[10px] bg-[#06101F] flex items-center justify-center">
              <Award className="w-6 h-6 text-emerald-400" />
            </div>
          </div>
          <span className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300 group-hover:bg-emerald-500 group-hover:text-slate-950 transition-all">
            <ArrowRight className="w-4 h-4" />
          </span>
        </div>

        <div className="relative z-10 mt-4">
          <h4 className="text-base font-extrabold text-white tracking-tight group-hover:text-emerald-300 transition-colors">
            DigiLocker Verification
          </h4>
          <p className="text-xs text-text-secondary mt-1 leading-relaxed">
            Institutional credential verification via authorized federated identity repository.
          </p>
        </div>

        <div className="relative z-10 mt-4 flex items-center gap-2 text-[11px] font-semibold text-emerald-400">
          <span>Sandbox Ready</span>
          <span className="text-[10px] text-text-secondary">Instant Attestation</span>
        </div>
      </div>

      {/* 3. Upload Evidence & Synthetic Benchmark */}
      <div
        onClick={onRunBenchmark}
        className="group relative overflow-hidden rounded-2xl p-5 cursor-pointer transition-all duration-300 bg-gradient-to-br from-[#7965FF]/25 via-[rgba(20,48,82,0.6)] to-[rgba(10,25,48,0.7)] border border-purple-500/40 hover:border-purple-300 shadow-[0_8px_32px_0_rgba(121,101,255,0.2)] hover:shadow-[0_12px_40px_0_rgba(168,85,247,0.3)] hover:-translate-y-1"
      >
        <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/20 rounded-full blur-2xl group-hover:bg-purple-400/30 transition-all pointer-events-none" />

        <div className="relative z-10 flex items-start justify-between">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-[#7965FF] to-pink-500 p-0.5 shadow-md group-hover:scale-105 transition-transform">
            <div className="w-full h-full rounded-[10px] bg-[#06101F] flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-purple-300" />
            </div>
          </div>
          <span className="p-2 rounded-xl bg-purple-500/20 text-purple-300 group-hover:bg-[#7965FF] group-hover:text-white transition-all">
            <ArrowRight className="w-4 h-4" />
          </span>
        </div>

        <div className="relative z-10 mt-4">
          <h4 className="text-base font-extrabold text-white tracking-tight group-hover:text-purple-300 transition-colors">
            Viva Benchmarks & Evidence
          </h4>
          <p className="text-xs text-text-secondary mt-1 leading-relaxed">
            Execute academic fraud stress tests covering ELA tampering, replay attacks, and synthetic rings.
          </p>
        </div>

        <div className="relative z-10 mt-4 flex items-center gap-2 text-[11px] font-semibold text-purple-300">
          <span>4 Preset Test Scenarios</span>
          <span className="text-[10px] text-text-secondary">One-Click Run</span>
        </div>
      </div>
    </div>
  );
};
