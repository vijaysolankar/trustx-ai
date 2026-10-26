import React, { useState } from 'react';
import { GlassCard } from '../ui/GlassCard';
import {
  Sliders,
  ShieldCheck,
  Scale,
  Save,
  RotateCcw,
  AlertTriangle,
  Lock,
  CheckCircle2,
  Info,
  Server,
  Wifi,
  Globe,
  Smartphone,
  Download,
  Sun,
  Moon,
  Laptop,
  Monitor,
  Database,
  Cloud,
  CloudUpload,
  Activity,
  Layers,
  RefreshCw
} from 'lucide-react';
import { getApiBase, getCustomApiUrl, setCustomApiUrl, isDemoModeActive, getStoredCases, getStoredAuditChain, getMediaEngineReady } from '../../api';
import { useTheme } from '../../context/ThemeContext';
import {
  testFirestorePing,
  getFirestoreStats,
  bulkSyncCasesToFirestore,
  bulkSyncAuditChainToFirestore
} from '../../firebase';

interface SettingsViewProps {
  config: any;
  onSaveConfig?: (newConfig: any) => void;
  viewportMode?: 'responsive' | 'mobile-sim';
  onViewportModeChange?: (mode: 'responsive' | 'mobile-sim') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  config,
  onSaveConfig,
  viewportMode = 'responsive',
  onViewportModeChange
}) => {
  const [weights, setWeights] = useState({
    doc: config?.weights?.document_forensics ?? 0.35,
    bio: config?.weights?.biometric_liveness ?? 0.35,
    ctx: config?.weights?.contextual_behavior ?? 0.15,
    meta: config?.weights?.metadata_integrity ?? 0.15
  });

  const [thresholds, setThresholds] = useState({
    fastTrack: config?.thresholds?.low_risk_fast_track ?? 80.0,
    moderateReview: config?.thresholds?.moderate_risk_review ?? 60.0,
    highRiskFlag: config?.thresholds?.high_risk_flag ?? 40.0
  });

  const [allowAutomatedRejection, setAllowAutomatedRejection] = useState(
    config?.hitl_policy?.allow_automated_rejection ?? false
  );

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [customUrl, setCustomUrl] = useState(getCustomApiUrl() || '');
  const [apiSaveMsg, setApiSaveMsg] = useState<string | null>(null);
  const [testingEndpoint, setTestingEndpoint] = useState<boolean>(false);
  const [endpointTestResult, setEndpointTestResult] = useState<{
    tested: boolean;
    success: boolean;
    backendActive?: boolean;
    details?: string;
  } | null>(null);
  const { theme, actualTheme, setTheme } = useTheme();

  // Cloud Firestore Synchronization State
  const [firestorePing, setFirestorePing] = useState<{ tested: boolean; success: boolean; latencyMs?: number; error?: string } | null>(null);
  const [firestoreSyncMsg, setFirestoreSyncMsg] = useState<string | null>(null);
  const [firestoreLoading, setFirestoreLoading] = useState<boolean>(false);
  const [cloudStats, setCloudStats] = useState<{ casesCount: number; auditCount: number; reportsCount: number; usersCount: number } | null>(null);

  const totalWeight = Number((weights.doc + weights.bio + weights.ctx + weights.meta).toFixed(2));

  const handleSave = () => {
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
    if (onSaveConfig) {
      onSaveConfig({
        weights: {
          document_forensics: weights.doc,
          biometric_liveness: weights.bio,
          contextual_behavior: weights.ctx,
          metadata_integrity: weights.meta
        },
        thresholds: {
          low_risk_fast_track: thresholds.fastTrack,
          moderate_risk_review: thresholds.moderateReview,
          high_risk_flag: thresholds.highRiskFlag
        },
        hitl_policy: {
          allow_automated_rejection: allowAutomatedRejection
        }
      });
    }
  };

  const handleReset = () => {
    setWeights({
      doc: 0.35,
      bio: 0.35,
      ctx: 0.15,
      meta: 0.15
    });
    setThresholds({
      fastTrack: 80.0,
      moderateReview: 60.0,
      highRiskFlag: 40.0
    });
    setAllowAutomatedRejection(false);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <GlassCard variant="glow-purple" className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#7965FF] via-primary to-[#21D4FD] p-0.5 shadow-lg">
              <div className="w-full h-full rounded-[14px] bg-[#06101F] flex items-center justify-center">
                <Sliders className="w-6 h-6 text-[#21D4FD]" />
              </div>
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-white tracking-tight">
                System Calibration & Ethical Governance
              </h2>
              <p className="text-xs text-text-secondary mt-1 max-w-xl leading-relaxed">
                Tune multi-modal neural fusion coefficients and configure mandatory Human-in-the-Loop
                (HITL) review thresholds.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleReset}
              className="px-3.5 py-2 rounded-xl glass-card text-xs font-semibold text-text-secondary hover:text-white flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-primary to-[#21D4FD] text-slate-950 font-extrabold text-xs shadow-md hover:brightness-110 flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Policies</span>
            </button>
          </div>
        </div>

        {savedSuccess && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Calibration policies successfully saved and applied to Trust Fusion Engine.</span>
          </div>
        )}
      </GlassCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Multi-Modal Weights */}
        <GlassCard className="p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-text-primary">
                Multi-Modal Fusion Weights (Σ = 1.00)
              </h3>
              <p className="text-[11px] text-text-secondary">
                Relative contribution factor of each forensic vector to overall score
              </p>
            </div>
            <span
              className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full ${
                totalWeight === 1.0
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
              }`}
            >
              Sum: {totalWeight.toFixed(2)}
            </span>
          </div>

          <div className="space-y-4">
            {/* Doc forensics */}
            <div className="p-3 rounded-xl bg-[#06101F]/60 border border-glass-border space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-text-primary">Document Forensics (w_doc)</span>
                <strong className="text-[#21D4FD] font-mono">{Math.round(weights.doc * 100)}%</strong>
              </div>
              <input
                type="range"
                min="0.10"
                max="0.60"
                step="0.05"
                value={weights.doc}
                onChange={(e) => setWeights({ ...weights, doc: parseFloat(e.target.value) })}
                className="w-full accent-primary"
              />
            </div>

            {/* Biometric Liveness */}
            <div className="p-3 rounded-xl bg-[#06101F]/60 border border-glass-border space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-text-primary">Biometric Liveness (w_bio)</span>
                <strong className="text-purple-300 font-mono">{Math.round(weights.bio * 100)}%</strong>
              </div>
              <input
                type="range"
                min="0.10"
                max="0.60"
                step="0.05"
                value={weights.bio}
                onChange={(e) => setWeights({ ...weights, bio: parseFloat(e.target.value) })}
                className="w-full accent-purple-500"
              />
            </div>

            {/* Contextual Behavior */}
            <div className="p-3 rounded-xl bg-[#06101F]/60 border border-glass-border space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-text-primary">Contextual Behavior (w_ctx)</span>
                <strong className="text-amber-300 font-mono">{Math.round(weights.ctx * 100)}%</strong>
              </div>
              <input
                type="range"
                min="0.05"
                max="0.40"
                step="0.05"
                value={weights.ctx}
                onChange={(e) => setWeights({ ...weights, ctx: parseFloat(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>

            {/* Metadata Integrity */}
            <div className="p-3 rounded-xl bg-[#06101F]/60 border border-glass-border space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-text-primary">Metadata Integrity (w_meta)</span>
                <strong className="text-emerald-400 font-mono">{Math.round(weights.meta * 100)}%</strong>
              </div>
              <input
                type="range"
                min="0.05"
                max="0.40"
                step="0.05"
                value={weights.meta}
                onChange={(e) => setWeights({ ...weights, meta: parseFloat(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>
          </div>
        </GlassCard>

        {/* Decision Thresholds & Ethical HITL */}
        <GlassCard className="p-6 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-text-primary">
              Ethical Human-in-the-Loop (HITL) Policies
            </h3>
            <p className="text-[11px] text-text-secondary">
              Safety guardrails preventing discriminatory automated rejection
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[#06101F]/60 border border-glass-border flex justify-between items-center">
              <div>
                <span className="font-semibold text-text-primary block">Fast-Track Threshold</span>
                <span className="text-[10px] text-text-secondary">Direct pass without manual hold</span>
              </div>
              <strong className="text-emerald-400 font-mono text-sm">
                ≥ {thresholds.fastTrack} pts
              </strong>
            </div>

            <div className="p-3.5 rounded-xl bg-[#06101F]/60 border border-glass-border flex justify-between items-center">
              <div>
                <span className="font-semibold text-text-primary block">Moderate Risk Review</span>
                <span className="text-[10px] text-text-secondary">Requires qualified officer sign-off</span>
              </div>
              <strong className="text-[#21D4FD] font-mono text-sm">
                ≥ {thresholds.moderateReview} pts
              </strong>
            </div>

            <div className="p-3.5 rounded-xl bg-[#06101F]/60 border border-glass-border flex justify-between items-center">
              <div>
                <span className="font-semibold text-text-primary block">High Risk Flag</span>
                <span className="text-[10px] text-text-secondary">Elevated review & multi-officer escalation</span>
              </div>
              <strong className="text-amber-400 font-mono text-sm">
                ≥ {thresholds.highRiskFlag} pts
              </strong>
            </div>

            {/* Strict Automated Rejection Guardrail */}
            <div className="p-3.5 rounded-xl bg-[#06101F]/80 border border-glass-border flex items-center justify-between">
              <div>
                <span className="font-semibold text-text-primary block">
                  Automated Rejection Allowed
                </span>
                <span className="text-[10px] text-text-secondary">
                  IEEE P2863 recommendation: Keep strictly disabled
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowAutomatedRejection}
                  onChange={(e) => setAllowAutomatedRejection(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-rose-500" />
              </label>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#1687FF]/10 border border-[#1687FF]/30 text-xs text-[#21D4FD] flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            <span>Policy changes are sealed into cryptographic ledger upon confirmation.</span>
          </div>
        </GlassCard>

        {/* Backend Gateway & Deployment Connectivity Card */}
        <GlassCard className="p-6 md:col-span-2">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-text-primary">Backend API Gateway & Telemetry</h3>
              <p className="text-xs text-text-secondary">
                Configure runtime endpoint connectivity between web interface and forensic analysis engines.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-4">
            <div className="p-4 rounded-xl bg-[#06101F]/70 border border-glass-border flex flex-col justify-between">
              <div>
                <span className="text-xs font-semibold text-text-secondary block mb-1">
                  Active Execution Engine
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#18D6A0]" />
                  <span className="text-sm font-bold text-white">
                    {getCustomApiUrl() ? 'Live Remote FastAPI Backend' : 'Autonomous Client Model & Firestore Sync'}
                  </span>
                </div>
                <p className="text-[11px] text-text-secondary mt-2">
                  Active Base URL: <code className="font-mono text-cyan-300">{getApiBase()}</code>
                </p>
              </div>

              <div className="mt-3 pt-3 border-t border-glass-border flex items-center justify-between">
                <button
                  type="button"
                  disabled={testingEndpoint}
                  onClick={async () => {
                    setTestingEndpoint(true);
                    setEndpointTestResult(null);
                    try {
                      const res = await getMediaEngineReady();
                      if (res.backend) {
                        setEndpointTestResult({
                          tested: true,
                          success: true,
                          backendActive: true,
                          details: `FastAPI Backend Online: ${res.ai_detection_engine?.active_model || '2D-FFT Multi-Spectral'}`
                        });
                      } else {
                        setEndpointTestResult({
                          tested: true,
                          success: true,
                          backendActive: false,
                          details: `Autonomous Alternative Engine Active: ${res.ai_detection_engine?.active_model || 'SpectralResNet Client Model'}`
                        });
                      }
                    } catch (err: any) {
                      setEndpointTestResult({
                        tested: true,
                        success: false,
                        backendActive: false,
                        details: err.message || 'Connection test failed'
                      });
                    } finally {
                      setTestingEndpoint(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-semibold hover:bg-emerald-500/25 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Activity className={`w-3.5 h-3.5 ${testingEndpoint ? 'animate-spin' : ''}`} />
                  <span>{testingEndpoint ? 'Testing...' : 'Test Diagnostic Ping'}</span>
                </button>

                {endpointTestResult && (
                  <span
                    className={`text-[11px] font-mono px-2 py-0.5 rounded ${
                      endpointTestResult.success
                        ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                        : 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                    }`}
                  >
                    {endpointTestResult.details}
                  </span>
                )}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#06101F]/70 border border-glass-border">
              <span className="text-xs font-semibold text-text-secondary block mb-1">
                Custom FastAPI Backend URL
              </span>
              <div className="flex gap-2 mt-1">
                <input
                  type="text"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="e.g. http://localhost:8000/api"
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg glass-input text-white focus:outline-none placeholder:text-slate-500 font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    setCustomApiUrl(customUrl);
                    setApiSaveMsg(customUrl ? 'Custom API URL configured!' : 'Reset to default mode.');
                    setTimeout(() => setApiSaveMsg(null), 3000);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-semibold hover:bg-cyan-500/30 transition-all cursor-pointer"
                >
                  Save
                </button>
                {customUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomUrl('');
                      setCustomApiUrl(null);
                      setApiSaveMsg('Cleared custom URL.');
                      setTimeout(() => setApiSaveMsg(null), 3000);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs hover:text-white"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Presets */}
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <span className="text-[10px] text-text-secondary">Presets:</span>
                <button
                  type="button"
                  onClick={() => setCustomUrl('http://localhost:8000/api')}
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-cyan-950/60 border border-cyan-800/40 text-cyan-300 hover:bg-cyan-900/40 transition-colors"
                >
                  http://localhost:8000/api
                </button>
                <button
                  type="button"
                  onClick={() => setCustomUrl('http://127.0.0.1:8000/api')}
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-cyan-950/60 border border-cyan-800/40 text-cyan-300 hover:bg-cyan-900/40 transition-colors"
                >
                  http://127.0.0.1:8000/api
                </button>
              </div>

              {apiSaveMsg && (
                <span className="text-[11px] text-emerald-400 mt-2 block font-medium">
                  ✓ {apiSaveMsg} (Reload page to reconnect)
                </span>
              )}

              <p className="text-[10px] text-text-secondary mt-2 leading-relaxed">
                <Info className="w-3 h-3 inline mr-1 text-cyan-400" />
                Firebase Hosting operates autonomously via the client-side Alternative Media Intelligence Model with Error Level Analysis (ELA) and Fourier spectral validation.
              </p>
            </div>
          </div>
        </GlassCard>

        {/* Cloud Firestore Native & Data Sync */}
        <GlassCard className="p-6 md:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/30">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-text-primary">
                    Cloud Firestore Native Database
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                    Live Project: trustx-ai
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-text-secondary mt-0.5">
                  Synchronize cases, audit chains, and forensic reports with Google Cloud Firestore Native for multi-region durability and audit compliance.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={firestoreLoading}
                onClick={async () => {
                  setFirestoreLoading(true);
                  const ping = await testFirestorePing();
                  setFirestorePing({ tested: true, ...ping });
                  setFirestoreLoading(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-semibold hover:bg-amber-500/25 transition-all flex items-center gap-1.5 disabled:opacity-50"
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Test Ping</span>
              </button>

              <button
                type="button"
                disabled={firestoreLoading}
                onClick={async () => {
                  setFirestoreLoading(true);
                  const stats = await getFirestoreStats();
                  if (stats.connected) {
                    setCloudStats(stats);
                    setFirestoreSyncMsg(`Fetched cloud counts: ${stats.casesCount} cases, ${stats.auditCount} audit blocks`);
                  } else {
                    setFirestoreSyncMsg(`Stats fetch note: ${stats.error || 'Check rules'}`);
                  }
                  setFirestoreLoading(false);
                  setTimeout(() => setFirestoreSyncMsg(null), 5000);
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-300 dark:hover:bg-slate-700 transition-all flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${firestoreLoading ? 'animate-spin' : ''}`} />
                <span>Load Cloud Counts</span>
              </button>
            </div>
          </div>

          {/* Firestore Connection Badge & Ping Latency */}
          {firestorePing && (
            <div className={`p-3 rounded-xl mb-4 border text-xs flex items-center justify-between ${
              firestorePing.success
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
            }`}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {firestorePing.success
                    ? `Firestore Ping Nominal • Round-trip latency: ${firestorePing.latencyMs}ms • Database: projects/trustx-ai/databases/(default)`
                    : `Firestore Connection Alert: ${firestorePing.error}`}
                </span>
              </div>
            </div>
          )}

          {/* Cloud Collections Overview */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#06101F]/80 border border-slate-200 dark:border-glass-border">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-text-muted block">
                Collection: cases
              </span>
              <span className="text-lg font-black text-slate-900 dark:text-white mt-1 block">
                {cloudStats ? cloudStats.casesCount : 'Active Sync'}
              </span>
              <span className="text-[10px] text-slate-500">Adjudications & XAI</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#06101F]/80 border border-slate-200 dark:border-glass-border">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-text-muted block">
                Collection: audit_ledger
              </span>
              <span className="text-lg font-black text-slate-900 dark:text-white mt-1 block">
                {cloudStats ? cloudStats.auditCount : 'Immutable'}
              </span>
              <span className="text-[10px] text-slate-500">SHA-256 Ledger Blocks</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#06101F]/80 border border-slate-200 dark:border-glass-border">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-text-muted block">
                Collection: media_reports
              </span>
              <span className="text-lg font-black text-slate-900 dark:text-white mt-1 block">
                {cloudStats ? cloudStats.reportsCount : 'Real-Time'}
              </span>
              <span className="text-[10px] text-slate-500">ELA & 2D-FFT Findings</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#06101F]/80 border border-slate-200 dark:border-glass-border">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-text-muted block">
                Collection: users
              </span>
              <span className="text-lg font-black text-slate-900 dark:text-white mt-1 block">
                {cloudStats ? cloudStats.usersCount : 'Role Enforced'}
              </span>
              <span className="text-[10px] text-slate-500">Officers & Analysts</span>
            </div>
          </div>

          {/* Bulk Sync Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 dark:border-glass-border">
            <button
              type="button"
              disabled={firestoreLoading}
              onClick={async () => {
                setFirestoreLoading(true);
                const localCases = getStoredCases();
                const res = await bulkSyncCasesToFirestore(localCases);
                setFirestoreSyncMsg(`Successfully synchronized ${res.synced} case records to Cloud Firestore.`);
                setFirestoreLoading(false);
                setTimeout(() => setFirestoreSyncMsg(null), 5000);
              }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:brightness-110 text-white font-semibold text-xs flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <CloudUpload className="w-4 h-4" />
              <span>Push Local Cases to Cloud ({getStoredCases().length})</span>
            </button>

            <button
              type="button"
              disabled={firestoreLoading}
              onClick={async () => {
                setFirestoreLoading(true);
                const localChain = getStoredAuditChain();
                const res = await bulkSyncAuditChainToFirestore(localChain);
                setFirestoreSyncMsg(`Successfully mirrored ${res.synced} cryptographic audit blocks to Cloud Firestore.`);
                setFirestoreLoading(false);
                setTimeout(() => setFirestoreSyncMsg(null), 5000);
              }}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/30 font-semibold text-xs flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Layers className="w-4 h-4" />
              <span>Push Audit Ledger to Cloud ({getStoredAuditChain().length} Blocks)</span>
            </button>

            {firestoreSyncMsg && (
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {firestoreSyncMsg}
              </span>
            )}
          </div>
        </GlassCard>

        {/* Visual Appearance & Theme Selection */}
        <GlassCard className="p-6 md:col-span-2">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-text-primary">
                Visual Theme & Color Mode
              </h3>
              <p className="text-xs text-slate-600 dark:text-text-secondary mt-0.5">
                Select your preferred visual mode for the TrustX AI forensic workstation. System mode automatically adheres to your OS preference.
              </p>
            </div>
            <div className="text-xs font-mono text-slate-500">
              Active: <strong className="text-[#1687FF] dark:text-[#21D4FD] uppercase">{actualTheme} Mode</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Light Mode Card */}
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                theme === 'light'
                  ? 'bg-blue-50/80 border-[#1687FF] shadow-[0_0_15px_rgba(22,135,255,0.2)]'
                  : 'bg-slate-100/70 dark:bg-slate-900/40 border-slate-200 dark:border-glass-border hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500">
                  <Sun className="w-5 h-5" />
                </div>
                {theme === 'light' && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1687FF] text-white">
                    Active
                  </span>
                )}
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">Light Mode</h4>
                <p className="text-[11px] text-slate-500 dark:text-text-secondary mt-1 leading-snug">
                  High-contrast soft off-white surface optimized for daytime review and bright lighting.
                </p>
              </div>
            </button>

            {/* Dark Mode Card */}
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                theme === 'dark'
                  ? 'bg-primary/20 border-[#21D4FD] shadow-[0_0_15px_rgba(33,212,253,0.25)]'
                  : 'bg-slate-100/70 dark:bg-slate-900/40 border-slate-200 dark:border-glass-border hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-[#21D4FD]/15 text-[#21D4FD]">
                  <Moon className="w-5 h-5" />
                </div>
                {theme === 'dark' && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#21D4FD] text-slate-950">
                    Active
                  </span>
                )}
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">Dark Liquid Glass</h4>
                <p className="text-[11px] text-slate-500 dark:text-text-secondary mt-1 leading-snug">
                  Signature cybersecurity dark navy enclave with glowing neon cyan accents.
                </p>
              </div>
            </button>

            {/* System Mode Card */}
            <button
              type="button"
              onClick={() => setTheme('system')}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                theme === 'system'
                  ? 'bg-purple-500/15 border-purple-400 shadow-[0_0_15px_rgba(121,101,255,0.2)]'
                  : 'bg-slate-100/70 dark:bg-slate-900/40 border-slate-200 dark:border-glass-border hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-purple-500/15 text-purple-400">
                  <Laptop className="w-5 h-5" />
                </div>
                {theme === 'system' && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500 text-white">
                    Auto ({actualTheme})
                  </span>
                )}
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">System Synchronized</h4>
                <p className="text-[11px] text-slate-500 dark:text-text-secondary mt-1 leading-snug">
                  Automatically syncs with your operating system light and dark schedule.
                </p>
              </div>
            </button>
          </div>
        </GlassCard>

        {/* Android Native Workstation Application */}
        <GlassCard className="p-6 md:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-text-primary">TrustX AI Android Application</h3>
                <p className="text-xs text-text-secondary mt-0.5">
                  Native Android package (APK) compiled with camera document intake, liveness checks, and offline verification support.
                </p>
                <div className="flex items-center gap-3 mt-2 text-[11px] text-text-secondary font-mono">
                  <span>Package: <strong className="text-slate-300">ai.trustx.app</strong></span>
                  <span>•</span>
                  <span>Size: <strong className="text-emerald-400">4.6 MB</strong></span>
                  <span>•</span>
                  <span>Build: <strong className="text-cyan-400">v2.4 Debug</strong></span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
              <a
                href="/api/download/apk"
                download="trustx-ai-debug.apk"
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-[#21D4FD] text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(24,214,160,0.3)] hover:opacity-95 transition-all cursor-pointer"
                title="Direct APK Download from Backend API"
              >
                <Download className="w-4 h-4" />
                <span>Download APK</span>
              </a>
              <a
                href="/trustx-ai-app.zip"
                download="trustx-ai-app.zip"
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                title="ZIP Archive containing APK for all platforms"
              >
                <Download className="w-4 h-4 text-cyan-400" />
                <span>Download ZIP</span>
              </a>
            </div>
          </div>
        </GlassCard>

        {/* Device Preview & Testing Sandbox */}
        {onViewportModeChange && (
          <GlassCard className="p-6 md:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-text-primary">
                  Responsive Testing & Device Simulator
                </h3>
                <p className="text-xs text-slate-600 dark:text-text-secondary mt-0.5">
                  Internal testing control to preview the application layout in a simulated mobile device frame.
                </p>
              </div>

              <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#0A1930]/80 border border-slate-200 dark:border-glass-border">
                <button
                  type="button"
                  onClick={() => onViewportModeChange('responsive')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    viewportMode === 'responsive'
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-slate-600 dark:text-text-secondary hover:text-slate-900 dark:hover:text-text-primary'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Desktop (Responsive)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onViewportModeChange('mobile-sim')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    viewportMode === 'mobile-sim'
                      ? 'bg-[#21D4FD] text-slate-950 font-bold shadow-sm'
                      : 'text-slate-600 dark:text-text-secondary hover:text-slate-900 dark:hover:text-text-primary'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mobile App Sim</span>
                </button>
              </div>
            </div>
          </GlassCard>
        )}
      </div>
    </div>
  );
};
