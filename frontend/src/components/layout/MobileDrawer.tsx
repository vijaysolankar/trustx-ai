import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  LayoutDashboard,
  ShieldPlus,
  FileCheck2,
  Cpu,
  Database,
  FileText,
  Sliders,
  ShieldCheck,
  ExternalLink,
  LogOut,
  Sparkles,
  Lock,
  Layers,
  History,
  Mail
} from 'lucide-react';
import { NavTab } from './DesktopSidebar';
import { UserProfile } from '../../types';
import { TrustXLogo } from '../ui/TrustXLogo';
import { ThemeToggle } from '../ui/ThemeToggle';

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  userProfile: UserProfile;
  onOpenDigiLocker: () => void;
  onOpenBenchmarks: () => void;
  onLogout?: () => void;
}

export const MobileDrawer: React.FC<MobileDrawerProps> = ({
  isOpen,
  onClose,
  activeTab,
  onSelectTab,
  userProfile,
  onOpenDigiLocker,
  onOpenBenchmarks,
  onLogout
}) => {
  const menuItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'overview', label: 'Overview Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'media-authenticity', label: 'AI Media & Document Analysis', icon: <Sparkles className="w-5 h-5" />, badge: 'Gemini' },
    { id: 'doc-forensics', label: 'OCR & Document Integrity', icon: <Layers className="w-5 h-5" />, badge: 'Core' },
    { id: 'media-history', label: 'Analysis History', icon: <History className="w-5 h-5" /> },
    { id: 'intake', label: 'Identity Intake', icon: <ShieldPlus className="w-5 h-5" />, badge: 'TKYC' },
    { id: 'cases', label: 'Verification Queue', icon: <FileCheck2 className="w-5 h-5" /> },
    { id: 'ai-engine', label: 'AI Forensics Engine', icon: <Cpu className="w-5 h-5" />, badge: 'Active' },
    { id: 'emails', label: 'Official Emails', icon: <Mail className="w-5 h-5" /> },
    { id: 'audit', label: 'Audit Logs & Ledger', icon: <Database className="w-5 h-5" /> },
    { id: 'reports', label: 'Verification Reports', icon: <FileText className="w-5 h-5" /> },
    { id: 'settings', label: 'System Calibration', icon: <Sliders className="w-5 h-5" /> }
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-md"
          />

          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 280 }}
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation menu"
            className="fixed inset-y-0 left-0 z-50 w-80 max-w-[85vw] glass-panel border-r border-[var(--glass-border)] px-5 pt-[max(env(safe-area-inset-top,0px),1.25rem)] pb-[max(env(safe-area-inset-bottom,0px),1.25rem)] flex flex-col justify-between gap-4 overflow-y-auto overscroll-contain shadow-2xl"
          >
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[var(--tx-border)]">
                <TrustXLogo variant="full" size="md" theme="auto" showTagline={false} />

                <button
                  onClick={onClose}
                  className="p-1.5 rounded-xl text-[var(--tx-text)] bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)]"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="my-4 p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] flex items-center justify-center font-bold text-base border border-[var(--tx-border)]">
                    {userProfile.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold text-[var(--tx-text)] truncate">
                      {userProfile.name}
                    </div>
                    <div className="text-xs text-[var(--tx-cta)] font-bold">
                      {userProfile.role}
                    </div>
                    <div className="text-[10px] text-[var(--tx-muted)] mt-0.5">
                      Badge: {userProfile.badgeId}
                    </div>
                  </div>
                </div>
              </div>

              <nav className="space-y-1">
                {menuItems.map((item) => {
                  const isActive = activeTab === item.id;

                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        onSelectTab(item.id);
                        onClose();
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                        isActive
                          ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)] shadow-sm'
                          : 'text-[var(--tx-text)] hover:bg-[var(--tx-highlight)]'
                      }`}
                    >
                      <div className="shrink-0">{item.icon}</div>
                      <span className="flex-1 min-w-0 truncate text-left">{item.label}</span>
                      {item.badge && (
                        <span className={`shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full border border-[var(--tx-border)] ${
                          isActive
                            ? 'bg-[var(--tx-bg)] text-[var(--tx-text)]'
                            : 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
                        }`}>
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="mt-4 pt-4 border-t border-[var(--tx-border)] space-y-2">
                <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-[var(--tx-muted)]">
                  Special Modules
                </div>
                <button
                  onClick={() => {
                    onOpenDigiLocker();
                    onClose();
                  }}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)]"
                >
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[var(--tx-cta)]" />
                    DigiLocker Fast Check
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => {
                    onOpenBenchmarks();
                    onClose();
                  }}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)]"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[var(--tx-cta)]" />
                    Viva Benchmarks Specimen
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-[var(--tx-border)] space-y-3 shrink-0">
              <div className="space-y-1.5 px-0.5">
                <div className="text-[10px] uppercase font-bold text-[var(--tx-muted)]">
                  Appearance Theme
                </div>
                <ThemeToggle variant="segmented" size="sm" className="w-full justify-between" />
              </div>

              {onLogout && (
                <button
                  onClick={() => {
                    onClose();
                    onLogout();
                  }}
                  className="w-full py-2.5 px-3 rounded-xl tx-btn-primary flex items-center justify-center gap-2 text-xs font-bold cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out Session</span>
                </button>
              )}

              <div className="text-center">
                <div className="flex items-center justify-center gap-1.5 text-xs text-[var(--tx-muted)]">
                  <Lock className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                  <span>AES-256 Verified Session</span>
                </div>
                <p className="text-[10px] text-[var(--tx-muted)] mt-1">
                  TrustX AI © 2026 Academic Research Prototype
                </p>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
