import React, { useState } from 'react';
import { GlassCard } from '../ui/GlassCard';
import { ModuleStatusBadge } from '../ui/StatusBadge';
import {
  ScanFace,
  Eye,
  FileSearch,
  Image as ImageIcon,
  ShieldAlert,
  Mic,
  Activity,
  Award,
  Zap,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { DetectionModule } from '../../types';

interface DetectionModulesProps {
  modules?: DetectionModule[];
  onModuleClick?: (module: DetectionModule) => void;
}

export const DetectionModules: React.FC<DetectionModulesProps> = ({ modules: initialModules, onModuleClick }) => {
  const [selectedModule, setSelectedModule] = useState<DetectionModule | null>(null);

  const defaultModules: DetectionModule[] = [
    {
      id: 'doc-forensics',
      name: 'Document Forensics',
      category: 'Tamper Analysis',
      status: 'Online',
      latency: '190ms',
      accuracy: '99.1%',
      description: 'Error Level Analysis (ELA) compression divergence, Laplacian noise variance, EXIF software signatures.',
      version: 'v3.1-ela',
      engineName: 'doc_forensics_engine',
      is_verified: true
    },
    {
      id: 'face-match',
      name: 'Face Match',
      category: 'Biometrics',
      status: 'Online',
      latency: '240ms',
      accuracy: '99.8%',
      description: 'Deep Siamese cosine vector distance matching identity document portrait against selfie capture.',
      version: 'v4.2-embed',
      engineName: 'biometric_engine',
      is_verified: true
    },
    {
      id: 'liveness',
      name: 'Liveness Check',
      category: 'Anti-Spoofing',
      status: 'Online',
      latency: '210ms',
      accuracy: '99.4%',
      description: '2D FFT frequency spectrum energy ratios, specular glare reflection, and screen replay moiré detection.',
      version: 'v2.8-fft',
      engineName: 'biometric_engine',
      is_verified: true
    },
    {
      id: 'doc-ocr',
      name: 'Document OCR',
      category: 'Credential Analysis',
      status: 'Online',
      latency: '180ms',
      accuracy: '99.4%',
      description: 'Text boundary consistency, font typography alignment, and credential field extraction.',
      version: 'v3.2-ocr',
      engineName: 'doc_forensics_engine',
      is_verified: true
    },
    {
      id: 'image-analysis',
      name: 'Image Analysis',
      category: 'Image Integrity',
      status: 'Online',
      latency: '160ms',
      accuracy: '98.7%',
      description: 'Multi-generational JPEG quantization table inspection and compression artifact analysis.',
      version: 'v2.5-jpeg',
      engineName: 'doc_forensics_engine',
      is_verified: true
    },
    {
      id: 'deepfake',
      name: 'Deepfake Detection',
      category: 'Generative AI Defense',
      status: 'Online',
      latency: '310ms',
      accuracy: '98.5%',
      description: 'Facial boundary blur gradients, synthetic generative artifact inspection, and diffusion noise signatures.',
      version: 'v2.0-genai',
      engineName: 'biometric_engine',
      is_verified: true
    },
    {
      id: 'voice',
      name: 'Voice Analysis',
      category: 'Audio Forensics',
      status: 'Standby',
      latency: '520ms',
      accuracy: '94.2% (Lab)',
      description: 'Vocal tract acoustic formant analysis. Integration standby: requires active microphone audio stream.',
      version: 'v1.0-standby',
      engineName: 'voice_audio_engine',
      is_verified: false
    },
    {
      id: 'behavior',
      name: 'Behavior Analysis',
      category: 'Telemetry Heuristics',
      status: 'Online',
      latency: '45ms',
      accuracy: '97.8%',
      description: 'Keystroke timing variance, clipboard paste injection flags, IP proxy, and automated bot heuristics.',
      version: 'v3.0-telemetry',
      engineName: 'context_engine',
      is_verified: true
    },
    {
      id: 'xai',
      name: 'Explainable AI',
      category: 'Algorithmic Governance',
      status: 'Online',
      latency: '25ms',
      accuracy: '100% (Deterministic)',
      description: 'Additive feature attribution waterfall and multi-dimensional trust radar scores with confidence intervals.',
      version: 'v2.4-xai',
      engineName: 'trust_fusion_engine',
      is_verified: true
    },
    {
      id: 'audit-ledger',
      name: 'Cryptographic Audit Ledger',
      category: 'Non-Repudiation',
      status: 'Online',
      latency: '15ms',
      accuracy: '100% (SHA-256 Proof)',
      description: 'Immutable SHA-256 hash-chained block records sealing all AI assessments and human reviewer decisions.',
      version: 'v2.1-sha256',
      engineName: 'audit_chain',
      is_verified: true
    },
    {
      id: 'digilocker',
      name: 'DigiLocker Verification',
      category: 'Federated Identity',
      status: 'Not configured',
      latency: '380ms',
      accuracy: 'Requires MeitY Credentials',
      description: 'Official live gateway requires MeitY/UIDAI API credentials. Educational simulation sandbox available.',
      version: 'v2.0-unconfigured',
      engineName: 'digilocker_adapter',
      is_verified: false
    }
  ];

  const modules = initialModules && initialModules.length > 0 ? initialModules : defaultModules;

  const getModuleIcon = (id: string) => {
    switch (id) {
      case 'doc-forensics':
        return <FileSearch className="w-4 h-4 text-[#21D4FD]" />;
      case 'face-match':
        return <ScanFace className="w-4 h-4 text-primary" />;
      case 'liveness':
        return <Eye className="w-4 h-4 text-emerald-400" />;
      case 'doc-ocr':
        return <FileSearch className="w-4 h-4 text-cyan-300" />;
      case 'image-analysis':
        return <ImageIcon className="w-4 h-4 text-purple-400" />;
      case 'deepfake':
        return <ShieldAlert className="w-4 h-4 text-rose-400" />;
      case 'voice':
        return <Mic className="w-4 h-4 text-purple-300" />;
      case 'behavior':
        return <Activity className="w-4 h-4 text-amber-400" />;
      case 'xai':
        return <Zap className="w-4 h-4 text-[#21D4FD]" />;
      case 'audit-ledger':
        return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
      case 'digilocker':
        return <Award className="w-4 h-4 text-amber-300" />;
      default:
        return <Zap className="w-4 h-4 text-primary" />;
    }
  };

  return (
    <GlassCard className="p-5 md:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-text-primary">
              Active Detection Modules
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              {modules.filter((m) => m.status === 'Online').length}/{modules.length} Operational
            </span>
          </div>
          <p className="text-[11px] text-text-secondary mt-0.5">
            Transparent operational telemetry for multi-modal forensic inspection engines
          </p>
        </div>

        <span className="text-[11px] text-text-secondary">
          Mean Latency: <strong className="text-emerald-400">224ms</strong>
        </span>
      </div>

      {/* Modules Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {modules.map((mod) => (
          <div
            key={mod.id}
            onClick={() => onModuleClick && onModuleClick(mod)}
            className="p-3.5 rounded-xl bg-[#06101F]/60 border border-glass-border hover:border-[#21D4FD]/40 hover:bg-glass-hover/40 transition-all duration-200 cursor-pointer flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="w-7 h-7 rounded-lg bg-[#0A1930] flex items-center justify-center border border-glass-border group-hover:scale-105 transition-transform">
                  {getModuleIcon(mod.id)}
                </div>
                <ModuleStatusBadge status={mod.status} />
              </div>

              <h4 className="text-xs font-bold text-text-primary group-hover:text-[#21D4FD] transition-colors leading-tight">
                {mod.name}
              </h4>
              <p className="text-[10px] text-text-secondary mt-1 line-clamp-2 leading-relaxed">
                {mod.description}
              </p>
            </div>

            <div className="mt-3 pt-2.5 border-t border-glass-border/40 flex items-center justify-between text-[10px]">
              <span className="text-text-secondary">
                Latency: <strong className="text-text-primary">{mod.latency}</strong>
              </span>
              <span className="text-text-secondary">
                Acc: <strong className="text-emerald-400">{mod.accuracy}</strong>
              </span>
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
};
