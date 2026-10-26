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
      label: 'Media',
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
      <div className="glass-panel pointer-events-auto rounded-full px-2 py-1.5 flex items-center justify-between gap-1 border border-glass-border shadow-[0_8px_32px_0_rgba(0,0,0,0.6),0_0_20px_rgba(22,135,255,0.2)] max-w-md w-full backdrop-blur-2xl bg-[#0A1930]/90">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className="relative flex-1 flex flex-col items-center justify-center py-1.5 px-2 rounded-full transition-all duration-200 group"
              aria-label={tab.label}
            >
              {isActive && (
                <motion.div
                  layoutId="bottom-nav-active"
                  className="absolute inset-0 rounded-full bg-gradient-to-tr from-primary/35 via-[#21D4FD]/20 to-purple-500/20 border border-[#21D4FD]/50 shadow-[0_0_12px_rgba(33,212,253,0.3)]"
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              )}

              <div className="relative z-10 flex flex-col items-center">
                <div
                  className={`transition-colors duration-200 ${
                    isActive ? 'text-[#21D4FD]' : 'text-text-secondary group-hover:text-text-primary'
                  }`}
                >
                  {tab.icon}
                </div>
                <span
                  className={`text-[10px] font-medium mt-0.5 leading-none transition-colors ${
                    isActive ? 'text-white font-bold' : 'text-text-secondary'
                  }`}
                >
                  {tab.label}
                </span>

                {/* Badge for Pending Cases */}
                {tab.badge !== undefined && (
                  <span className="absolute -top-1 -right-2 flex h-3.5 min-w-3.5 items-center justify-center px-1 rounded-full bg-amber-500 text-[8px] font-bold text-slate-950 shadow-sm">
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
