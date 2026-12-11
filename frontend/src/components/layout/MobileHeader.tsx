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
      } px-2.5 sm:px-4 pt-[max(env(safe-area-inset-top,0px),0.625rem)] pb-2 glass-panel border-b border-[var(--glass-border)] transition-colors duration-200 ${className}`.trim()}
    >
      <div className="flex items-center justify-between gap-1.5 w-full min-w-0">
        <div className="flex items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
          {canGoBack && onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="w-9 h-9 p-1.5 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-cta)] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Go back to previous screen"
              title="Go back"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenDrawer}
              className="w-9 h-9 p-1.5 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Open navigation menu"
              title="Open menu"
            >
              <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}

          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
            <TrustXLogo variant="compact" size="sm" theme="auto" showSecuredBadge={false} />

            <button
              onClick={onRefreshHealth}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[var(--tx-bg)] border border-[var(--tx-border)] cursor-pointer hover:bg-[var(--tx-highlight)] transition-colors shrink-0"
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
                    ? 'bg-[var(--tx-cta)]'
                    : 'bg-[var(--tx-warning)] animate-pulse'
                }`}
              />
              <span className="hidden min-[380px]:inline text-[9px] font-bold text-[var(--tx-text)] leading-none">
                {health?.backend_healthy && health?.status === 'healthy' ? 'Secured' : 'Offline'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsSearchOpen(!isSearchOpen)}
            className={`w-9 h-9 p-1.5 rounded-xl transition-all flex items-center justify-center shrink-0 border border-[var(--tx-border)] cursor-pointer ${
              isSearchOpen
                ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                : 'bg-[var(--tx-bg)] text-[var(--tx-text)] hover:bg-[var(--tx-highlight)]'
            }`}
            aria-label="Toggle search bar"
            title="Search cases"
          >
            {isSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>

          <ThemeToggle
            variant="compact"
            size="sm"
            className="!h-9 !w-9 !px-0 rounded-xl shrink-0 flex items-center justify-center"
          />

          <button
            type="button"
            onClick={onNotificationClick}
            className="relative w-9 h-9 p-1.5 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] active:scale-95 transition-transform flex items-center justify-center shrink-0 cursor-pointer"
            aria-label={`View security alerts (${unreadAlertsCount} unread)`}
            title="Security alerts"
          >
            <Bell className="w-4 h-4" />
            {unreadAlertsCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full px-1 bg-[var(--tx-cta)] text-[9px] font-bold text-[var(--tx-cta-text)] border border-[var(--tx-border)]">
                {unreadAlertsCount > 9 ? '9+' : unreadAlertsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenDrawer}
            className="w-9 h-9 rounded-xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] flex items-center justify-center font-bold text-xs border border-[var(--tx-border)] shrink-0 cursor-pointer"
            aria-label={`Officer profile: ${userProfile.name || 'User'}`}
            title={`Officer: ${userProfile.name || 'User'}`}
          >
            {(userProfile.name || 'U').charAt(0)}
          </button>
        </div>
      </div>

      {isSearchOpen && (
        <div className="pt-2.5 mt-2 border-t border-[var(--tx-border)]">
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
