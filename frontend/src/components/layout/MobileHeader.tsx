import React, { useState } from 'react';
import { Menu, Bell, ChevronLeft, Search, X } from 'lucide-react';
import { HealthInfo, UserProfile, CaseRecord } from '../../types';
import { TrustXLogo } from '../ui/TrustXLogo';
import { ThemeToggle } from '../ui/ThemeToggle';
import { GlobalSearchBar } from './GlobalSearchBar';

interface MobileHeaderProps {
  onOpenDrawer: () => void;
  onNotificationClick: () => void;
  unreadAlertsCount: number;
  userProfile: UserProfile;
  health: HealthInfo | null;
  onSelectCase?: (caseRecord: CaseRecord) => void;
  isSimulated?: boolean;
  className?: string;
  onRefreshHealth?: () => void;
  canGoBack?: boolean;
  onBack?: () => void;
}

export const MobileHeader: React.FC<MobileHeaderProps> = ({
  onOpenDrawer,
  onNotificationClick,
  unreadAlertsCount,
  userProfile,
  health,
  onSelectCase,
  isSimulated = false,
  className = '',
  onRefreshHealth,
  canGoBack = false,
  onBack
}) => {
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  return (
    <header
      className={`sticky top-0 z-40 shrink-0 w-full ${
        isSimulated ? '' : 'md:hidden'
      } px-4 pt-[max(env(safe-area-inset-top,0px),0.75rem)] pb-2.5 bg-white/90 dark:bg-[#06101F]/90 backdrop-blur-xl border-b border-slate-200 dark:border-glass-border/60 shadow-[0_4px_20px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.35)] transition-colors duration-200 ${className}`.trim()}
    >
      <div className="flex items-center justify-between">
        
        {/* Left: Navigation controls and Brand */}
        <div className="flex items-center gap-2">
          {canGoBack && onBack ? (
            <button
              onClick={onBack}
              className="p-2 rounded-xl glass-card-interactive text-[#1687FF] dark:text-[#21D4FD] hover:text-slate-900 dark:hover:text-white transition-colors"
              aria-label="Go back"
              title="Go back"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          ) : (
            <button
              onClick={onOpenDrawer}
              className="p-2 rounded-xl glass-card-interactive text-slate-800 dark:text-text-primary"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <div className="flex items-center gap-2">
            <TrustXLogo variant="compact" size="sm" theme="auto" />
            <button
              onClick={onRefreshHealth}
              className="flex items-center gap-1.5 text-left cursor-pointer group"
              title="Click to check connection"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  health?.backend_healthy && health?.status === 'healthy'
                    ? 'bg-emerald-500 dark:bg-emerald-400'
                    : 'bg-amber-400 animate-pulse'
                }`}
              />
              <span className="text-[9px] text-slate-500 dark:text-text-secondary leading-none group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                {health?.backend_healthy && health?.status === 'healthy' ? 'Online' : 'Offline'}
              </span>
            </button>
          </div>
        </div>

        {/* Right: Search, Theme Toggle, Notifications & User Avatar */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Mobile Search Toggle */}
          <button
            onClick={() => setIsSearchOpen(!isSearchOpen)}
            className={`p-2 rounded-xl transition-all ${
              isSearchOpen
                ? 'bg-[#1687FF]/20 text-[#1687FF] dark:text-[#21D4FD] border border-[#1687FF]/30'
                : 'glass-card text-slate-600 dark:text-text-secondary hover:text-slate-900 dark:hover:text-text-primary'
            }`}
            aria-label="Toggle search bar"
          >
            {isSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>

          {/* Theme Switcher Toggle */}
          <ThemeToggle variant="compact" size="sm" />

          <button
            onClick={onNotificationClick}
            className="relative p-2 rounded-xl glass-card text-slate-600 dark:text-text-secondary hover:text-slate-900 dark:hover:text-text-primary active:scale-95 transition-transform"
            aria-label="View security alerts"
          >
            <Bell className="w-4 h-4" />
            {unreadAlertsCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-3.5 min-w-3.5 items-center justify-center">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3.5 min-w-3.5 items-center justify-center px-1 bg-rose-500 text-[9px] font-bold text-white shadow-sm">
                  {unreadAlertsCount}
                </span>
              </span>
            )}
          </button>

          <button
            onClick={onOpenDrawer}
            className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#1687FF] to-[#7965FF] flex items-center justify-center text-white font-bold text-xs shadow-sm border border-slate-200 dark:border-glass-border"
            aria-label="User profile"
          >
            {userProfile.name.charAt(0)}
          </button>
        </div>

      </div>

      {/* Expandable Mobile Search Bar */}
      {isSearchOpen && (
        <div className="pt-2.5 mt-2 border-t border-slate-200/60 dark:border-glass-border/40">
          <GlobalSearchBar
            isMobile={true}
            onSelectCase={onSelectCase || (() => {})}
            onCloseMobile={() => setIsSearchOpen(false)}
          />
        </div>
      )}
    </header>
  );
};
