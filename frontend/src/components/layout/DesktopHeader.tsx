import React, { useState } from 'react';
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
  searchQuery = '',
  onSearchChange,
  onSelectCase,
  onNotificationClick,
  unreadAlertsCount,
  userProfile,
  onProfileClick,
  onLogout,
  className = '',
  canGoBack = false,
  onBack
}) => {
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);

  return (
    <header className={`hidden md:block sticky top-0 z-40 w-full shrink-0 bg-white/85 dark:bg-[#06101F]/85 backdrop-blur-xl border-b border-slate-200 dark:border-glass-border/60 shadow-[0_4px_24px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.4)] transition-colors duration-200 ${className}`.trim()}>
      <div className="max-w-[1600px] w-full mx-auto px-4 lg:px-8 py-2.5 flex items-center justify-between">
        
        {/* Logo and Tagline */}
        <div className="flex items-center gap-3.5">
          <TrustXLogo variant="full" size="md" theme="auto" showTagline={true} />

          {canGoBack && onBack && (
            <button
              onClick={onBack}
              className="ml-2 flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-card text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-[#1687FF]/50 dark:hover:border-[#21D4FD]/50 transition-all shadow-sm"
              title="Go back to previous view"
              aria-label="Go back"
            >
              <ChevronLeft className="w-4 h-4 text-[#1687FF] dark:text-[#21D4FD]" />
              <span>Back</span>
            </button>
          )}
        </div>

        {/* Global Search Bar with live debounced search and keyboard navigation */}
        <div className="flex-1 max-w-md mx-6 hidden md:block">
          <GlobalSearchBar onSelectCase={onSelectCase || (() => {})} />
        </div>

        {/* Right Action Tools: Health Badge, Notifications, Theme, User Profile */}
        <div className="flex items-center gap-3">
          
          {/* Real System Telemetry Indicator */}
          <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-[#0A1930]/80 border border-slate-200 dark:border-glass-border text-xs">
            <span
              className={`w-2 h-2 rounded-full ${
                health?.backend_healthy && health?.status === 'healthy'
                  ? 'bg-emerald-500 shadow-[0_0_8px_#18D6A0]'
                  : 'bg-amber-400 animate-pulse'
              }`}
            />
            <span className="text-slate-600 dark:text-text-secondary text-[11px]">
              Backend:{' '}
              <strong className="text-slate-900 dark:text-text-primary">
                {health?.backend_healthy && health?.status === 'healthy' ? 'Online' : 'Offline (Demo)'}
              </strong>
            </span>
            {health?.ocr_available !== undefined && (
              <span
                className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold ${
                  health.ocr_available
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                }`}
              >
                OCR: {health.ocr_available ? 'Ready' : 'Fallback'}
              </span>
            )}
          </div>

          {/* Notifications Button */}
          <button
            onClick={onNotificationClick}
            className="relative p-2.5 rounded-xl glass-card-interactive hover:border-cyan-400/50 transition-all text-text-secondary hover:text-text-primary group"
            aria-label="View security alerts"
          >
            <Bell className={`w-4 h-4 transition-transform duration-200 ${unreadAlertsCount > 0 ? 'group-hover:rotate-12 text-slate-200' : ''}`} />
            {unreadAlertsCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-4 min-w-4 items-center justify-center px-1 bg-rose-500 text-[10px] font-bold text-white shadow-[0_0_8px_rgba(255,85,118,0.5)]">
                  {unreadAlertsCount}
                </span>
              </span>
            )}
          </button>

          {/* Theme Switcher Toggle */}
          <ThemeToggle variant="compact" size="md" />

          {/* User Profile Pill & Dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
              className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl glass-card-interactive border border-glass-border text-left"
            >
              <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#1687FF] to-[#7965FF] flex items-center justify-center text-white font-bold text-xs shadow-sm">
                {userProfile.name.charAt(0)}
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-semibold text-text-primary leading-tight">
                  {userProfile.name}
                </div>
                <div className="text-[10px] text-text-secondary leading-none">
                  {userProfile.role}
                </div>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 text-text-secondary hidden sm:block transition-transform duration-200 ${isProfileDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {isProfileDropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  transition={{ duration: 0.15, ease: 'easeOut' }}
                  className="absolute right-0 mt-2 w-60 rounded-2xl glass-panel border border-slate-200 dark:border-glass-border shadow-2xl p-2.5 z-50 backdrop-blur-2xl bg-white/95 dark:bg-[#0A1930]/95"
                >
                  <div className="px-3 py-2 border-b border-slate-200 dark:border-glass-border/60">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{userProfile.name}</p>
                    <p className="text-[10px] text-slate-500 dark:text-text-secondary truncate">{userProfile.email}</p>
                    <div className="flex items-center justify-between mt-2 pt-1 border-t border-slate-100 dark:border-glass-border/40">
                      <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#1687FF]/20 text-[#1687FF] dark:text-[#21D4FD] border border-[#1687FF]/30 dark:border-[#21D4FD]/30">
                        {userProfile.badgeId}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">Cleared</span>
                    </div>
                  </div>

                  {/* Theme Switcher in Profile Menu */}
                  <div className="px-2 py-2 border-b border-slate-200 dark:border-glass-border/60">
                    <div className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 px-1 mb-1.5">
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
                      className="w-full mt-1.5 px-3 py-2 rounded-xl text-left text-xs font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-500/15 flex items-center gap-2 transition-colors cursor-pointer"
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
