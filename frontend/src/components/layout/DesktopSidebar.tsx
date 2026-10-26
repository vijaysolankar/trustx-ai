import React from 'react';
import {
  LayoutDashboard,
  ShieldPlus,
  FileCheck2,
  Cpu,
  Database,
  FileText,
  Sliders,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Lock,
  Layers,
  FileImage,
  Video,
  History
} from 'lucide-react';
import { TrustXLogo } from '../ui/TrustXLogo';

export type NavTab = 
  | 'overview' 
  | 'media-authenticity'
  | 'image-forensics'
  | 'video-forensics'
  | 'doc-forensics' 
  | 'media-history'
  | 'intake' 
  | 'cases' 
  | 'ai-engine' 
  | 'audit' 
  | 'reports' 
  | 'settings';

interface DesktopSidebarProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  pendingCasesCount: number;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  activeTab,
  onTabChange,
  isCollapsed,
  onToggleCollapse,
  pendingCasesCount
}) => {
  const navItems: {
    id: NavTab;
    label: string;
    icon: React.ReactNode;
    badge?: number | string;
    badgeColor?: string;
  }[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="w-5 h-5" />
    },
    {
      id: 'media-authenticity',
      label: 'Media Authenticity',
      icon: <Sparkles className="w-5 h-5 text-[#21D4FD]" />,
      badge: 'AI v2.4',
      badgeColor: 'bg-cyan-500/20 text-[#21D4FD] border border-cyan-500/30'
    },
    {
      id: 'image-forensics',
      label: 'Image Forensics',
      icon: <FileImage className="w-5 h-5" />
    },
    {
      id: 'video-forensics',
      label: 'Video Forensics',
      icon: <Video className="w-5 h-5" />
    },
    {
      id: 'doc-forensics',
      label: 'Document Integrity',
      icon: <Layers className="w-5 h-5" />,
      badge: 'Core',
      badgeColor: 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
    },
    {
      id: 'media-history',
      label: 'Analysis History',
      icon: <History className="w-5 h-5" />
    },
    {
      id: 'intake',
      label: 'Identity Intake',
      icon: <ShieldPlus className="w-5 h-5" />,
      badge: 'TKYC',
      badgeColor: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
    },
    {
      id: 'cases',
      label: 'Verification Queue',
      icon: <FileCheck2 className="w-5 h-5" />,
      badge: pendingCasesCount > 0 ? pendingCasesCount : undefined,
      badgeColor: 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
    },
    {
      id: 'ai-engine',
      label: 'AI Engine',
      icon: <Cpu className="w-5 h-5" />
    },
    {
      id: 'audit',
      label: 'Audit Ledger',
      icon: <Database className="w-5 h-5" />
    },
    {
      id: 'reports',
      label: 'Verification Reports',
      icon: <FileText className="w-5 h-5" />
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Sliders className="w-5 h-5" />
    }
  ];

  return (
    <aside
      className={`sticky top-0 h-full shrink-0 hidden md:flex flex-col z-30 py-4 pl-4 lg:pl-8 pr-2 transition-all duration-300 ease-in-out ${
        isCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      <div className="glass-panel rounded-2xl h-full p-3 flex flex-col justify-between border border-slate-200 dark:border-glass-border shadow-glass overflow-hidden">
        
        {/* Top Brand Header with Collapse / Expand Toggle Button */}
        {isCollapsed ? (
          <div className="pb-3 mb-1 border-b border-slate-200 dark:border-glass-border/40 flex flex-col items-center gap-2.5 shrink-0">
            <TrustXLogo variant="symbol" size="sm" theme="auto" />
            <button
              onClick={onToggleCollapse}
              className="p-1.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-[#1687FF]/50 dark:hover:border-[#21D4FD]/50 transition-all shadow-sm focus:outline-none focus:ring-2 focus:ring-[#1687FF]"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <ChevronRight className="w-4 h-4 text-[#1687FF] dark:text-[#21D4FD]" />
            </button>
          </div>
        ) : (
          <div className="pb-3 mb-1 border-b border-slate-200 dark:border-glass-border/40 flex items-center justify-between px-1 shrink-0">
            <TrustXLogo variant="compact" size="md" theme="auto" />
            <button
              onClick={onToggleCollapse}
              className="p-1.5 rounded-xl text-slate-500 hover:text-slate-950 dark:text-text-secondary dark:hover:text-white hover:bg-slate-100 dark:hover:bg-glass-hover/60 border border-transparent hover:border-slate-300 dark:hover:border-glass-border transition-all focus:outline-none focus:ring-2 focus:ring-[#1687FF]"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Item List */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden space-y-1.5 pr-1 min-h-0">
          <div className="px-3 py-1.5 text-[10px] font-bold text-slate-500 dark:text-text-secondary uppercase tracking-wider">
            {!isCollapsed ? 'Navigation' : '•••'}
          </div>

          {navItems.map((item) => {
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                title={isCollapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 group relative ${
                  isActive
                    ? 'bg-gradient-to-r from-primary/30 to-[#21D4FD]/15 text-slate-900 dark:text-white border border-[#21D4FD]/40 shadow-[0_0_15px_rgba(22,135,255,0.25)]'
                    : 'text-slate-600 dark:text-text-secondary hover:text-slate-950 dark:hover:text-text-primary hover:bg-glass-hover/40 border border-transparent'
                }`}
              >
                {/* Active Indicator Glow Bar */}
                {isActive && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-6 rounded-r-full bg-[#21D4FD] shadow-[0_0_8px_#21D4FD]" />
                )}

                <div
                  className={`transition-colors duration-200 ${
                    isActive ? 'text-[#21D4FD]' : 'text-text-secondary group-hover:text-text-primary'
                  }`}
                >
                  {item.icon}
                </div>

                {!isCollapsed && (
                  <span className="flex-1 text-left truncate">{item.label}</span>
                )}

                {!isCollapsed && item.badge && (
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                      item.badgeColor || 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Bottom Section: Security Status Pill & Collapse Toggle */}
        <div className="space-y-2 pt-3 mt-2 border-t border-glass-border/40 shrink-0">
          {!isCollapsed && (
            <div className="p-3 rounded-xl bg-[#06101F]/60 border border-glass-border/50 text-left">
              <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                <span>Zero Trust Security</span>
              </div>
              <p className="text-[10px] text-text-secondary mt-1 leading-snug">
                Cryptographic immutability & active biometric anti-spoofing enabled.
              </p>
            </div>
          )}

          <button
            onClick={onToggleCollapse}
            className="w-full flex items-center justify-center gap-2 p-2 rounded-xl text-slate-600 dark:text-text-secondary hover:text-slate-950 dark:hover:text-text-primary hover:bg-slate-100 dark:hover:bg-glass-hover/50 text-xs font-semibold border border-slate-200/60 dark:border-glass-border/40 transition-all shadow-xs"
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4 text-[#1687FF] dark:text-[#21D4FD]" />
            ) : (
              <>
                <ChevronLeft className="w-4 h-4 text-[#1687FF] dark:text-[#21D4FD]" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>

      </div>
    </aside>
  );
};
