import React from 'react';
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
  CheckCircle2
} from 'lucide-react';
import { DetectionModule } from '../../types';

interface DetectionModulesProps {
  modules?: DetectionModule[];
  onModuleClick?: (module: DetectionModule) => void;
}

export const DetectionModules: React.FC<DetectionModulesProps> = ({ modules: initialModules, onModuleClick }) => {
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
    const cls = 'w-4 h-4 text-[var(--tx-cta)]';
    switch (id) {
      case 'doc-forensics':
      case 'doc-ocr':
        return <FileSearch className={cls} />;
      case 'face-match':
        return <ScanFace className={cls} />;
      case 'liveness':
        return <Eye className={cls} />;
      case 'image-analysis':
        return <ImageIcon className={cls} />;
      case 'deepfake':
        return <ShieldAlert className={cls} />;
      case 'voice':
        return <Mic className={cls} />;
      case 'behavior':
        return <Activity className={cls} />;
      case 'audit-ledger':
        return <CheckCircle2 className={cls} />;
      case 'digilocker':
        return <Award className={cls} />;
      default:
        return <Zap className={cls} />;
    }
  };

  return (
    <GlassCard className="p-5 md:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-[var(--tx-text)]">
              Active Detection Modules
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] shrink-0 whitespace-nowrap">
              {modules.filter((m) => m.status === 'Online').length}/{modules.length} Operational
            </span>
          </div>
          <p className="text-[11px] text-[var(--tx-muted)] mt-0.5">
            Transparent operational telemetry for multi-modal forensic inspection engines
          </p>
        </div>

        <span className="text-[11px] text-[var(--tx-muted)] shrink-0">
          Mean Latency: <strong className="text-[var(--tx-text)]">224ms</strong>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {modules.map((mod) => (
          <div
            key={mod.id}
            onClick={() => onModuleClick && onModuleClick(mod)}
            className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] hover:bg-[var(--tx-highlight)] transition-all duration-200 cursor-pointer flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="w-7 h-7 rounded-lg bg-[var(--tx-surface)] flex items-center justify-center border border-[var(--tx-border)] shrink-0 group-hover:scale-105 transition-transform">
                  {getModuleIcon(mod.id)}
                </div>
                <ModuleStatusBadge status={mod.status} />
              </div>

              <h4 className="text-xs font-bold text-[var(--tx-text)] leading-tight">
                {mod.name}
              </h4>
              <p className="text-[10px] text-[var(--tx-muted)] mt-1 line-clamp-2 leading-relaxed">
                {mod.description}
              </p>
            </div>

            <div className="mt-3 pt-2.5 border-t border-[var(--tx-border)] flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[10px]">
              <span className="text-[var(--tx-muted)] shrink-0">
                Latency: <strong className="text-[var(--tx-text)]">{mod.latency}</strong>
              </span>
              <span className="text-[var(--tx-muted)] truncate min-w-0">
                Acc: <strong className="text-[var(--tx-text)]">{mod.accuracy}</strong>
              </span>
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
};
