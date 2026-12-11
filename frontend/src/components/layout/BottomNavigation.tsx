import React from 'react';
import { LayoutDashboard, ShieldPlus, FileCheck2, Sparkles, MoreHorizontal } from 'lucide-react';
import { motion } from 'framer-motion';

export type MobileTab = 'overview' | 'media-authenticity' | 'intake' | 'doc-forensics' | 'cases' | 'ai-engine' | 'more';

interface BottomNavigationProps {
  activeTab: MobileTab;
  onTabChange: (tab: MobileTab) => void;
  pendingCasesCount: number;
  isSimulated?: boolean;
}

export const BottomNavigation: React.FC<BottomNavigationProps> = ({
  activeTab,
  onTabChange,
  pendingCasesCount,
  isSimulated = false
}) => {
  const tabs: {
    id: MobileTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    {
      id: 'overview',
      label: 'Home',
      icon: <LayoutDashboard className="w-5 h-5" />
    },
    {
      id: 'media-authenticity',
      label: 'AI Analysis',
      icon: <Sparkles className="w-5 h-5" />
    },
    {
      id: 'intake',
      label: 'Intake',
      icon: <ShieldPlus className="w-5 h-5" />
    },
    {
      id: 'cases',
      label: 'Cases',
      icon: <FileCheck2 className="w-5 h-5" />,
      badge: pendingCasesCount > 0 ? pendingCasesCount : undefined
    },
    {
      id: 'more',
      label: 'More',
      icon: <MoreHorizontal className="w-5 h-5" />
    }
  ];

  return (
    <nav
      className={
        isSimulated
          ? 'absolute bottom-3 inset-x-0 z-40 px-3 flex justify-center pointer-events-none'
          : 'fixed bottom-0 inset-x-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom,0px),0.75rem)] pt-1 md:hidden flex justify-center pointer-events-none'
      }
    >
      <div className="pointer-events-auto rounded-full px-2 py-1.5 flex items-center justify-between gap-1 glass-panel border border-[var(--glass-border)] shadow-xl max-w-md w-full">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className="relative flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 px-1.5 sm:px-2 rounded-full transition-all duration-200 group cursor-pointer"
              aria-label={tab.label}
            >
              {isActive && (
                <motion.div
                  layoutId="bottom-nav-active"
                  className="absolute inset-0 rounded-full bg-[var(--tx-cta)] border border-[var(--tx-border)]"
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              )}

              <div className="relative z-10 flex flex-col items-center min-w-0 max-w-full">
                <div
                  className={`transition-colors duration-200 ${
                    isActive ? 'text-[var(--tx-cta-text)]' : 'text-[var(--tx-text)]'
                  }`}
                >
                  {tab.icon}
                </div>
                <span
                  className={`text-[10px] font-bold mt-0.5 leading-none transition-colors truncate max-w-full ${
                    isActive ? 'text-[var(--tx-cta-text)]' : 'text-[var(--tx-text)]'
                  }`}
                >
                  {tab.label}
                </span>

                {tab.badge !== undefined && (
                  <span className="absolute -top-1 -right-2 flex h-3.5 min-w-3.5 items-center justify-center px-1 rounded-full bg-[var(--tx-warning)] text-[var(--tx-warning-text)] border border-[var(--tx-border)] text-[8px] font-bold">
                    {tab.badge}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
