import React from 'react';
import { motion } from 'framer-motion';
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
  History,
  Mail
} from 'lucide-react';
import { TrustXLogo } from '../ui/TrustXLogo';

export type NavTab =
  | 'overview'
  | 'media-authenticity'
  | 'doc-forensics'
  | 'media-history'
  | 'intake'
  | 'cases'
  | 'emails'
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
    isWarningBadge?: boolean;
  }[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="w-5 h-5" />
    },
    {
      id: 'media-authenticity',
      label: 'AI Media & Doc Analysis',
      icon: <Sparkles className="w-5 h-5" />,
      badge: 'Gemini'
    },
    {
      id: 'doc-forensics',
      label: 'OCR & Document Integrity',
      icon: <Layers className="w-5 h-5" />,
      badge: 'Core'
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
      badge: 'TKYC'
    },
    {
      id: 'cases',
      label: 'Verification Queue',
      icon: <FileCheck2 className="w-5 h-5" />,
      badge: pendingCasesCount > 0 ? pendingCasesCount : undefined,
      isWarningBadge: true
    },
    {
      id: 'ai-engine',
      label: 'AI Engine',
      icon: <Cpu className="w-5 h-5" />
    },
    {
      id: 'emails',
      label: 'Official Emails',
      icon: <Mail className="w-5 h-5" />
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
      className={`sticky top-0 h-full shrink-0 hidden md:flex flex-col z-30 py-4 pr-2 transition-all duration-300 ease-in-out ${
        isCollapsed ? 'w-20 pl-2.5' : 'w-64 lg:w-68 pl-4 lg:pl-6'
      }`}
    >
      <div className="glass-panel rounded-2xl h-full p-2.5 flex flex-col justify-between border border-[var(--glass-border)] shadow-glass overflow-hidden">
        <div className={`pb-2.5 mb-1 border-b border-[var(--tx-border)] flex items-center shrink-0 ${
          isCollapsed ? 'justify-center' : 'justify-between px-1.5'
        }`}>
          {!isCollapsed && (
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--tx-muted)] truncate">
              Workstation
            </span>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            className="h-8 w-8 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] flex items-center justify-center transition-all shadow-sm cursor-pointer shrink-0"
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4 text-[var(--tx-cta)]" />
            ) : (
              <ChevronLeft className="w-4 h-4 text-[var(--tx-cta)]" />
            )}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overflow-x-hidden space-y-1 pr-0.5 min-h-0">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                title={isCollapsed ? item.label : undefined}
                className={`w-full flex items-center rounded-xl text-xs font-bold transition-all duration-200 group relative cursor-pointer ${
                  isCollapsed ? 'justify-center px-0 py-2.5' : 'gap-2.5 px-3 py-2'
                } ${
                  isActive
                    ? 'text-[var(--tx-cta-text)] border border-[var(--tx-border)] shadow-sm'
                    : 'text-[var(--tx-text)] hover:bg-[var(--tx-highlight)] border border-transparent'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="desktop-sidebar-active-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-[var(--tx-cta)] to-violet-500 shadow-[0_4px_14px_rgba(124,58,237,0.32)]"
                  />
                )}
                {isActive && (
                  <span className="relative z-10 shrink-0 w-1 h-5 rounded-r-full bg-[var(--tx-cta-text)] -ml-1" />
                )}

                <div className="relative z-10 shrink-0">{item.icon}</div>

                {!isCollapsed && (
                  <span className="relative z-10 flex-1 min-w-0 text-left truncate">{item.label}</span>
                )}

                {!isCollapsed && item.badge && (
                  <span
                    className={`relative z-10 shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-[var(--tx-border)] ${
                      item.isWarningBadge
                        ? 'bg-[var(--tx-warning)] text-[var(--tx-warning-text)]'
                        : isActive
                        ? 'bg-[var(--tx-bg)] text-[var(--tx-text)]'
                        : 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {!isCollapsed && (
          <div className="pt-2.5 mt-2 border-t border-[var(--tx-border)] shrink-0">
            <div className="p-2.5 rounded-xl glass-navy text-left">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--tx-text)]">
                <Lock className="w-3.5 h-3.5 text-[var(--tx-cta)] shrink-0" />
                <span className="truncate">Zero Trust Security</span>
              </div>
              <p className="text-[10px] text-[var(--tx-muted)] mt-1 leading-snug">
                Cryptographic immutability &amp; active biometric anti-spoofing enabled.
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
