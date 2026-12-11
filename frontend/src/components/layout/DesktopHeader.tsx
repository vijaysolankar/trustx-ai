import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  ChevronDown,
  LogOut,
  ChevronLeft
} from 'lucide-react';
import { HealthInfo, UserProfile, CaseRecord } from '../../types';
import { TrustXLogo } from '../ui/TrustXLogo';
import { ThemeToggle } from '../ui/ThemeToggle';
import { DynamicCallBadge } from '../ui/LiquidAnimations';
import { GlobalSearchBar } from './GlobalSearchBar';

interface DesktopHeaderProps {
  health: HealthInfo | null;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onSelectCase?: (caseRecord: CaseRecord) => void;
  onNotificationClick: () => void;
  unreadAlertsCount: number;
  userProfile: UserProfile;
  onProfileClick: () => void;
  onLogout?: () => void;
  viewportMode?: 'responsive' | 'mobile-sim';
  onViewportModeChange?: (mode: 'responsive' | 'mobile-sim') => void;
  className?: string;
  canGoBack?: boolean;
  onBack?: () => void;
}

export const DesktopHeader: React.FC<DesktopHeaderProps> = ({
  health,
  onSelectCase,
  onNotificationClick,
  unreadAlertsCount,
  userProfile,
  onLogout,
  className = '',
  canGoBack = false,
  onBack
}) => {
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isProfileDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsProfileDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsProfileDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isProfileDropdownOpen]);

  return (
    <header className={`hidden md:block sticky top-0 z-40 w-full shrink-0 glass-panel border-b border-[var(--glass-border)] transition-colors duration-200 ${className}`.trim()}>
      <div className="max-w-[1600px] w-full mx-auto px-4 lg:px-8 py-2.5 flex items-center justify-between gap-3 min-w-0">
        <div className="flex items-center gap-3 shrink-0">
          <TrustXLogo variant="full" size="md" theme="auto" showTagline={true} />

          {canGoBack && onBack && (
            <button
              type="button"
              onClick={onBack}
              className="ml-1 h-9 flex items-center gap-1.5 px-3 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] transition-all shadow-sm cursor-pointer"
              title="Go back to previous view"
              aria-label="Go back"
            >
              <ChevronLeft className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
              <span>Back</span>
            </button>
          )}
        </div>

        <div className="flex-1 min-w-0 max-w-md mx-2 lg:mx-6 hidden md:block">
          <GlobalSearchBar onSelectCase={onSelectCase || (() => {})} />
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* System Telemetry Indicator */}
          <div className="hidden xl:flex items-center gap-2 h-9 px-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-xs shrink-0">
            <span
              className={`w-2 h-2 rounded-full ${
                health?.backend_healthy && health?.status === 'healthy'
                  ? 'bg-[var(--tx-cta)]'
                  : 'bg-[var(--tx-warning)] animate-pulse'
              }`}
            />
            <span className="text-[var(--tx-muted)] text-[11px]">
              Backend:{' '}
              <strong className="text-[var(--tx-text)]">
                {health?.backend_healthy && health?.status === 'healthy' ? 'Online' : 'Offline'}
              </strong>
            </span>
            {health?.ocr_available !== undefined && (
              <span
                className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold border border-[var(--tx-border)] ${
                  health.ocr_available
                    ? 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
                    : 'bg-[var(--tx-warning)] text-[var(--tx-warning-text)]'
                }`}
              >
                OCR: {health.ocr_available ? 'Ready' : 'UNAVAILABLE'}
              </span>
            )}
          </div>

          <div className="hidden xl:block shrink-0">
            <DynamicCallBadge connected={Boolean(health?.backend_healthy)} />
          </div>

          {/* Notifications Button */}
          <button
            type="button"
            onClick={onNotificationClick}
            className="relative h-9 w-9 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] transition-all text-[var(--tx-text)] flex items-center justify-center group cursor-pointer shrink-0"
            aria-label="View security alerts"
          >
            <Bell className={`w-4 h-4 transition-transform duration-200 ${unreadAlertsCount > 0 ? 'group-hover:rotate-12' : ''}`} />
            {unreadAlertsCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 bg-[var(--tx-cta)] text-[10px] font-bold text-[var(--tx-cta-text)] border border-[var(--tx-border)]">
                {unreadAlertsCount}
              </span>
            )}
          </button>

          {/* Header Theme Toggle (data-theme="light" | "dark" persisted in localStorage) */}
          <ThemeToggle variant="compact" size="md" />

          {/* User Profile Pill & Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
              className="h-9 flex items-center gap-2 pl-1.5 pr-2.5 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-left transition-all cursor-pointer"
            >
              <div className="w-6 h-6 rounded-lg bg-[var(--tx-cta)] text-[var(--tx-cta-text)] flex items-center justify-center font-bold text-xs border border-[var(--tx-border)] shrink-0">
                {(userProfile.name || 'U').charAt(0)}
              </div>
              <div className="hidden sm:block text-left min-w-0 max-w-[140px]">
                <div className="text-xs font-bold text-[var(--tx-text)] leading-tight truncate">
                  {userProfile.name || 'TrustX User'}
                </div>
                <div className="text-[10px] text-[var(--tx-muted)] leading-none truncate">
                  {userProfile.role}
                </div>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 text-[var(--tx-text)] hidden sm:block shrink-0 transition-transform duration-200 ${isProfileDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {isProfileDropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  transition={{ duration: 0.15, ease: 'easeOut' }}
                  className="absolute right-0 mt-2 w-60 rounded-2xl glass-panel border border-[var(--glass-border)] shadow-2xl p-2.5 z-50"
                >
                  <div className="px-3 py-2 border-b border-[var(--tx-border)]">
                    <p className="text-xs font-bold text-[var(--tx-text)] truncate">{userProfile.name}</p>
                    <p className="text-[10px] text-[var(--tx-muted)] truncate">{userProfile.email}</p>
                    <div className="flex items-center justify-between gap-2 mt-2 pt-1 border-t border-[var(--tx-border)]">
                      <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
                        {userProfile.badgeId}
                      </span>
                      <span className="text-[10px] text-[var(--tx-muted)] font-mono font-semibold">Cleared</span>
                    </div>
                  </div>

                  <div className="px-2 py-2 border-b border-[var(--tx-border)]">
                    <div className="text-[10px] uppercase font-bold text-[var(--tx-muted)] px-1 mb-1.5">
                      Visual Theme
                    </div>
                    <ThemeToggle variant="segmented" size="sm" className="w-full justify-between" />
                  </div>

                  {onLogout && (
                    <button
                      onClick={() => {
                        setIsProfileDropdownOpen(false);
                        onLogout();
                      }}
                      className="w-full mt-1.5 px-3 py-2 rounded-xl text-left text-xs font-bold text-[var(--tx-cta-text)] bg-[var(--tx-cta)] hover:opacity-90 flex items-center gap-2 transition-opacity cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out Session</span>
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
};
