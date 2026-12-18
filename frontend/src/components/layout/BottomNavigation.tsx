import React from 'react';
import { LayoutDashboard, ShieldPlus, FileCheck2, Sparkles, MoreHorizontal } from 'lucide-react';
import { LiquidTabs } from '../motion';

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
      icon: <LayoutDashboard className="w-4 h-4" />
    },
    {
      id: 'media-authenticity',
      label: 'AI Analysis',
      icon: <Sparkles className="w-4 h-4" />
    },
    {
      id: 'intake',
      label: 'Intake',
      icon: <ShieldPlus className="w-4 h-4" />
    },
    {
      id: 'cases',
      label: 'Cases',
      icon: <FileCheck2 className="w-4 h-4" />,
      badge: pendingCasesCount > 0 ? pendingCasesCount : undefined
    },
    {
      id: 'more',
      label: 'More',
      icon: <MoreHorizontal className="w-4 h-4" />
    }
  ];

  return (
    <nav
      aria-label="Officer mobile navigation"
      className={
        isSimulated
          ? 'absolute bottom-3 inset-x-0 z-40 px-3 flex justify-center pointer-events-none'
          : 'fixed bottom-0 inset-x-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom,0px),0.75rem)] pt-1 md:hidden flex justify-center pointer-events-none'
      }
    >
      <div className="pointer-events-auto max-w-md w-full flex justify-center">
        <LiquidTabs
          ariaLabel="Officer console sections"
          layout="compact"
          layoutId="officer-bottom-nav-pill"
          activeTab={activeTab}
          onChange={onTabChange}
          tabs={tabs}
          className="w-full justify-between shadow-xl"
        />
      </div>
    </nav>
  );
};
