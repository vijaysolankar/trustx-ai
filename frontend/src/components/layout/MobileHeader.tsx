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
      } px-2.5 sm:px-4 pt-[max(env(safe-area-inset-top,0px),0.625rem)] pb-2 bg-white/90 dark:bg-[#06101F]/90 backdrop-blur-xl border-b border-slate-200 dark:border-glass-border/60 shadow-[0_4px_20px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.35)] transition-colors duration-200 ${className}`.trim()}
    >
      <div className="flex items-center justify-between gap-1 w-full min-w-0">
        
        {/* Left: Navigation controls and Brand */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
          {canGoBack && onBack ? (
            <button
              onClick={onBack}
              className="w-8 h-8 p-1.5 rounded-xl glass-card-interactive text-[#1687FF] dark:text-[#21D4FD] hover:text-slate-900 dark:hover:text-white transition-colors flex items-center justify-center shrink-0 focus-visible:ring-2 focus-visible:ring-[#21D4FD]"
              aria-label="Go back to previous screen"
              title="Go back"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          ) : (
            <button
              onClick={onOpenDrawer}
              className="w-8 h-8 p-1.5 rounded-xl glass-card-interactive text-slate-800 dark:text-text-primary flex items-center justify-center shrink-0 focus-visible:ring-2 focus-visible:ring-[#21D4FD]"
              aria-label="Open navigation menu"
              title="Open menu"
            >
              <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}

          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
            <TrustXLogo variant="compact" size="sm" theme="auto" showSecuredBadge={false} />
            
            {/* Security Status Indicator */}
            <button
              onClick={onRefreshHealth}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-100/80 dark:bg-surface-glass/80 border border-slate-200/80 dark:border-glass-border/60 cursor-pointer group hover:border-[#1687FF]/50 transition-colors shrink-0 focus-visible:ring-2 focus-visible:ring-emerald-400"
              title={
                health?.backend_healthy && health?.status === 'healthy'
                  ? 'System Secured • Online (Click to refresh)'
                  : 'System Offline • Reconnecting (Click to refresh)'
              }
              aria-label={`Security status: ${
                health?.backend_healthy && health?.status === 'healthy' ? 'Secured and Online' : 'Offline'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  health?.backend_healthy && health?.status === 'healthy'
                    ? 'bg-emerald-500 dark:bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.7)]'
                    : 'bg-amber-400 animate-pulse shadow-[0_0_6px_rgba(251,191,36,0.7)]'
                }`}
              />
              <span className="hidden min-[380px]:inline text-[9px] font-semibold text-slate-600 dark:text-text-secondary leading-none group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                {health?.backend_healthy && health?.status === 'healthy' ? 'Secured' : 'Offline'}
              </span>
            </button>
          </div>
        </div>

        {/* Right: Search, Theme Toggle, Notifications & User Avatar */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Mobile Search Toggle */}
          <button
            onClick={() => setIsSearchOpen(!isSearchOpen)}
            className={`w-7.5 h-7.5 sm:w-8 sm:h-8 p-1.5 rounded-xl transition-all flex items-center justify-center shrink-0 focus-visible:ring-2 focus-visible:ring-[#21D4FD] ${
              isSearchOpen
                ? 'bg-[#1687FF]/20 text-[#1687FF] dark:text-[#21D4FD] border border-[#1687FF]/30'
                : 'glass-card text-slate-600 dark:text-text-secondary hover:text-slate-900 dark:hover:text-text-primary'
            }`}
            aria-label="Toggle search bar"
            title="Search cases"
          >
            {isSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>

          {/* Theme Switcher Toggle */}
          <ThemeToggle
            variant="compact"
            size="sm"
            className="!w-7.5 !h-7.5 sm:!w-8 sm:!h-8 !p-1.5 rounded-xl shrink-0 focus-visible:ring-2 focus-visible:ring-[#21D4FD]"
          />

          {/* Notifications Button */}
          <button
            onClick={onNotificationClick}
            className="relative w-7.5 h-7.5 sm:w-8 sm:h-8 p-1.5 rounded-xl glass-card text-slate-600 dark:text-text-secondary hover:text-slate-900 dark:hover:text-text-primary active:scale-95 transition-transform flex items-center justify-center shrink-0 focus-visible:ring-2 focus-visible:ring-[#21D4FD]"
            aria-label={`View security alerts (${unreadAlertsCount} unread)`}
            title="Security alerts"
          >
            <Bell className="w-4 h-4" />
            {unreadAlertsCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-3.5 min-w-3.5 items-center justify-center pointer-events-none">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3.5 min-w-3.5 items-center justify-center px-1 bg-rose-500 text-[9px] font-bold text-white shadow-xs">
                  {unreadAlertsCount > 9 ? '9+' : unreadAlertsCount}
                </span>
              </span>
            )}
          </button>

          {/* User Profile Avatar */}
          <button
            onClick={onOpenDrawer}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-tr from-[#1687FF] to-[#7965FF] flex items-center justify-center text-white font-bold text-xs shadow-xs border border-slate-200 dark:border-glass-border shrink-0 focus-visible:ring-2 focus-visible:ring-[#21D4FD]"
            aria-label={`Officer profile: ${userProfile.name}`}
            title={`Officer: ${userProfile.name}`}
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
