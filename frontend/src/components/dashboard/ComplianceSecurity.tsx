import React from 'react';
import { GlassCard } from '../ui/GlassCard';
import { Lock, ShieldCheck, Key, Database, Clock, EyeOff, CheckCircle2 } from 'lucide-react';

export const ComplianceSecurity: React.FC = () => {
  const securityItems = [
    {
      title: 'Data Encryption',
      status: 'AES-256 / SHA-256',
      description: 'Payloads hashed via SHA-256 for audit immutability; transport protected with TLS 1.3 encryption.',
      icon: <Lock className="w-4 h-4 text-[var(--tx-cta)]" />
    },
    {
      title: 'Role-Based Access (RBAC)',
      status: 'Active (3 Roles)',
      description: 'Enforces principle of least privilege across Qualified Officer, Forensic Investigator, and System Admin.',
      icon: <Key className="w-4 h-4 text-[var(--tx-cta)]" />
    },
    {
      title: 'Cryptographic Audit Ledger',
      status: 'Merkle Hash Chain',
      description: 'Every assessment and review decision appends a tamper-evident SHA-256 linked block.',
      icon: <Database className="w-4 h-4 text-[var(--tx-cta)]" />
    },
    {
      title: 'Configurable Data Retention',
      status: '90-Day Policy',
      description: 'Automated pruning and cryptographic purge mechanisms for biometric specimens after review completion.',
      icon: <Clock className="w-4 h-4 text-[var(--tx-cta)]" />
    },
    {
      title: 'Privacy & Consent Controls',
      status: 'Consent Enforced',
      description: 'Mandatory explicit applicant consent checkbox required before biometric model extraction.',
      icon: <EyeOff className="w-4 h-4 text-[var(--tx-cta)]" />
    }
  ];

  return (
    <GlassCard className="p-5 md:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[var(--tx-cta)] text-[var(--tx-cta-text)] flex items-center justify-center border border-[var(--tx-border)] shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[var(--tx-text)]">
              System Compliance &amp; Security Architecture
            </h3>
            <p className="text-[11px] text-[var(--tx-muted)]">
              Verified operational configurations implemented in TrustX AI core
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--tx-text)] bg-[var(--tx-highlight)] px-2.5 py-1 rounded-full border border-[var(--tx-border)] self-start sm:self-auto shrink-0 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tx-cta)] shrink-0" />
          Zero Trust Architecture Active
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
        {securityItems.map((item, idx) => (
          <div
            key={idx}
            className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex flex-col justify-between min-w-0"
          >
            <div>
              <div className="flex items-center justify-between gap-1.5 mb-2">
                <div className="w-7 h-7 rounded-lg bg-[var(--tx-surface)] flex items-center justify-center border border-[var(--tx-border)] shrink-0">
                  {item.icon}
                </div>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] shrink-0 whitespace-nowrap">
                  Verified
                </span>
              </div>

              <h4 className="text-xs font-bold text-[var(--tx-text)] leading-tight">
                {item.title}
              </h4>
              <div className="text-[10px] font-mono font-bold text-[var(--tx-cta)] mt-0.5">
                {item.status}
              </div>
              <p className="text-[10px] text-[var(--tx-muted)] mt-1.5 leading-relaxed">
                {item.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
};
