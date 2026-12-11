import React from 'react';
import { ShieldPlus, Award, Sparkles, ArrowRight } from 'lucide-react';

interface QuickActionsProps {
  onStartVerification: () => void;
  onOpenDigiLocker: () => void;
  onUploadEvidence: () => void;
  onRunBenchmark: () => void;
}

export const QuickActions: React.FC<QuickActionsProps> = ({
  onStartVerification,
  onOpenDigiLocker,
  onRunBenchmark
}) => {
  const cards = [
    {
      title: 'Start New Verification',
      desc: 'Upload identity document and biometric portrait for end-to-end multi-modal forensic inspection.',
      footerLeft: 'Launch Intake Pipeline',
      footerRight: 'TKYC Ready',
      icon: <ShieldPlus className="w-6 h-6" />,
      onClick: onStartVerification
    },
    {
      title: 'DigiLocker Verification',
      desc: 'Institutional credential verification via authorized federated identity repository.',
      footerLeft: 'Sandbox Ready',
      footerRight: 'Instant Attestation',
      icon: <Award className="w-6 h-6" />,
      onClick: onOpenDigiLocker
    },
    {
      title: 'Viva Benchmarks & Evidence',
      desc: 'Execute academic fraud stress tests covering ELA tampering, replay attacks, and synthetic rings.',
      footerLeft: '4 Preset Test Scenarios',
      footerRight: 'One-Click Run',
      icon: <Sparkles className="w-6 h-6" />,
      onClick: onRunBenchmark
    }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {cards.map((card) => (
        <div
          key={card.title}
          onClick={card.onClick}
          className="group relative overflow-hidden rounded-2xl p-5 cursor-pointer glass-card-interactive flex flex-col justify-between"
        >
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="w-12 h-12 rounded-xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)] flex items-center justify-center shadow-sm shrink-0 group-hover:scale-105 transition-transform">
                {card.icon}
              </div>
              <span className="p-2 rounded-xl bg-[var(--tx-bg)] text-[var(--tx-text)] border border-[var(--tx-border)] shrink-0 group-hover:bg-[var(--tx-cta)] group-hover:text-[var(--tx-cta-text)] transition-all">
                <ArrowRight className="w-4 h-4" />
              </span>
            </div>

            <div className="mt-4">
              <h4 className="text-base font-extrabold text-[var(--tx-text)] tracking-tight">
                {card.title}
              </h4>
              <p className="text-xs text-[var(--tx-muted)] mt-1 leading-relaxed">
                {card.desc}
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 text-[11px] font-bold text-[var(--tx-cta)]">
            <span className="min-w-0 truncate">{card.footerLeft}</span>
            <span className="text-[10px] text-[var(--tx-muted)] shrink-0 whitespace-nowrap">{card.footerRight}</span>
          </div>
        </div>
      ))}
    </div>
  );
};
