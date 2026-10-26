import React from 'react';
import { GlassCard } from '../ui/GlassCard';
import { Lock, ShieldCheck, Key, Database, Clock, EyeOff, CheckCircle2 } from 'lucide-react';

export const ComplianceSecurity: React.FC = () => {
  const securityItems = [
    {
      title: 'Data Encryption',
      status: 'AES-256 / SHA-256',
      description: 'Payloads hashed via SHA-256 for audit immutability; transport protected with TLS 1.3 encryption.',
      verified: true,
      icon: <Lock className="w-4 h-4 text-emerald-400" />
    },
    {
      title: 'Role-Based Access (RBAC)',
      status: 'Active (3 Roles)',
      description: 'Enforces principle of least privilege across Qualified Officer, Forensic Investigator, and System Admin.',
      verified: true,
      icon: <Key className="w-4 h-4 text-[#21D4FD]" />
    },
    {
      title: 'Cryptographic Audit Ledger',
      status: 'Merkle Hash Chain',
      description: 'Every assessment and review decision appends a tamper-evident SHA-256 linked block.',
      verified: true,
      icon: <Database className="w-4 h-4 text-purple-400" />
    },
    {
      title: 'Configurable Data Retention',
      status: '90-Day Policy',
      description: 'Automated pruning and cryptographic purge mechanisms for biometric specimens after review completion.',
      verified: true,
      icon: <Clock className="w-4 h-4 text-amber-400" />
    },
    {
      title: 'Privacy & Consent Controls',
      status: 'Consent Enforced',
      description: 'Mandatory explicit applicant consent checkbox required before biometric model extraction.',
      verified: true,
      icon: <EyeOff className="w-4 h-4 text-cyan-300" />
    }
  ];

  return (
    <GlassCard className="p-5 md:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 flex items-center justify-center border border-emerald-500/30">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-text-primary">
              System Compliance & Security Architecture
            </h3>
            <p className="text-[11px] text-text-secondary">
              Verified operational configurations implemented in TrustX AI core
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/25">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Zero Trust Architecture Active
        </span>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {securityItems.map((item, idx) => (
          <div
            key={idx}
            className="p-3.5 rounded-xl bg-[#06101F]/60 border border-glass-border flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="w-7 h-7 rounded-lg bg-[#0A1930] flex items-center justify-center border border-glass-border">
                  {item.icon}
                </div>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                  Verified
                </span>
              </div>

              <h4 className="text-xs font-bold text-text-primary leading-tight">
                {item.title}
              </h4>
              <div className="text-[10px] font-mono font-semibold text-[#21D4FD] mt-0.5">
                {item.status}
              </div>
              <p className="text-[10px] text-text-secondary mt-1.5 leading-relaxed">
                {item.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
};
