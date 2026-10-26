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
  HelpCircle,
  LogOut,
  Sparkles,
  Lock,
  Layers,
  FileImage,
  Video,
  History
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
    { id: 'media-authenticity', label: 'Media Authenticity', icon: <Sparkles className="w-5 h-5 text-[#21D4FD]" />, badge: 'AI v2.4' },
    { id: 'image-forensics', label: 'Image Forensics', icon: <FileImage className="w-5 h-5 text-cyan-400" /> },
    { id: 'video-forensics', label: 'Video Forensics', icon: <Video className="w-5 h-5 text-purple-400" /> },
    { id: 'doc-forensics', label: 'Document Integrity', icon: <Layers className="w-5 h-5 text-[#21D4FD]" />, badge: 'Core' },
    { id: 'media-history', label: 'Analysis History', icon: <History className="w-5 h-5 text-emerald-400" /> },
    { id: 'intake', label: 'Identity Intake', icon: <ShieldPlus className="w-5 h-5" />, badge: 'TKYC' },
    { id: 'cases', label: 'Verification Queue', icon: <FileCheck2 className="w-5 h-5" /> },
    { id: 'ai-engine', label: 'AI Forensics Engine', icon: <Cpu className="w-5 h-5" />, badge: 'Active' },
    { id: 'audit', label: 'Audit Logs & Ledger', icon: <Database className="w-5 h-5" /> },
    { id: 'reports', label: 'Verification Reports', icon: <FileText className="w-5 h-5" /> },
    { id: 'settings', label: 'System Calibration', icon: <Sliders className="w-5 h-5" /> }
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md"
          />

          {/* Slide-out Drawer Panel */}
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 280 }}
            className="fixed inset-y-0 left-0 z-50 w-80 max-w-[85vw] bg-white/95 dark:bg-[#0A1930]/95 backdrop-blur-2xl border-r border-slate-200 dark:border-glass-border p-5 flex flex-col justify-between overflow-y-auto overscroll-contain shadow-2xl"
          >
            <div>
              {/* Header */}
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-glass-border">
                <TrustXLogo variant="full" size="md" theme="auto" showTagline={false} />

                <button
                  onClick={onClose}
                  className="p-1.5 rounded-xl text-slate-500 dark:text-text-secondary hover:text-slate-900 dark:hover:text-white glass-card"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* User Profile Card */}
              <div className="my-4 p-3.5 rounded-xl glass-card border border-glass-border">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#1687FF] to-[#7965FF] flex items-center justify-center text-white font-bold text-base shadow-sm">
                    {userProfile.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold text-text-primary truncate">
                      {userProfile.name}
                    </div>
                    <div className="text-xs text-[#21D4FD] font-medium">
                      {userProfile.role}
                    </div>
                    <div className="text-[10px] text-text-secondary mt-0.5">
                      Badge: {userProfile.badgeId}
                    </div>
                  </div>
                </div>
              </div>

              {/* Navigation Destinations */}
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
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                        isActive
                          ? 'bg-gradient-to-r from-primary/30 to-[#21D4FD]/15 text-white border border-[#21D4FD]/40 shadow-sm'
                          : 'text-text-secondary hover:text-text-primary hover:bg-glass-hover/40'
                      }`}
                    >
                      <div className={isActive ? 'text-[#21D4FD]' : 'text-text-secondary'}>
                        {item.icon}
                      </div>
                      <span className="flex-1 text-left">{item.label}</span>
                      {item.badge && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-primary/20 text-[#21D4FD] border border-[#21D4FD]/30">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              {/* Shortcuts */}
              <div className="mt-4 pt-4 border-t border-glass-border space-y-2">
                <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-text-secondary">
                  Special Modules
                </div>
                <button
                  onClick={() => {
                    onOpenDigiLocker();
                    onClose();
                  }}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl bg-gradient-to-r from-[#1687FF]/10 to-[#21D4FD]/10 border border-[#21D4FD]/30 text-xs font-semibold text-[#21D4FD] hover:border-[#21D4FD]/60"
                >
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4" />
                    DigiLocker Fast Check
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => {
                    onOpenBenchmarks();
                    onClose();
                  }}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl bg-gradient-to-r from-[#7965FF]/10 to-[#21D4FD]/10 border border-[#7965FF]/30 text-xs font-semibold text-[#a5b4fc] hover:border-[#7965FF]/60"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#7965FF]" />
                    Viva Benchmarks Specimen
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Footer & Theme Controls */}
            <div className="pt-4 border-t border-slate-200 dark:border-glass-border space-y-3">
              {/* Theme Segmented Switcher */}
              <div className="space-y-1.5 px-0.5">
                <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-text-secondary">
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
                  className="w-full py-2.5 px-3 rounded-xl glass-card text-rose-600 dark:text-rose-300 hover:text-rose-700 dark:hover:text-rose-200 border border-rose-300 dark:border-rose-500/30 hover:bg-rose-500/15 flex items-center justify-center gap-2 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out Session</span>
                </button>
              )}

              <div className="text-center">
                <div className="flex items-center justify-center gap-1.5 text-xs text-text-secondary">
                  <Lock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>AES-256 Verified Session</span>
                </div>
                <p className="text-[10px] text-slate-500 mt-1">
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
