import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface ThemeToggleProps {
  variant?: 'segmented' | 'compact' | 'dropdown';
  className?: string;
  size?: 'sm' | 'md';
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  variant = 'compact',
  className = '',
  size = 'md'
}) => {
  const { actualTheme, setTheme } = useTheme();

  if (variant === 'segmented') {
    const options: { mode: 'light' | 'dark'; label: string; icon: React.ReactNode }[] = [
      { mode: 'light', label: 'Light', icon: <Sun className="w-4 h-4" /> },
      { mode: 'dark', label: 'Dark', icon: <Moon className="w-4 h-4" /> }
    ];

    return (
      <div
        className={`inline-flex items-center p-1 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] ${className}`}
        role="group"
        aria-label="Color theme selection"
      >
        {options.map((opt) => {
          const isActive = actualTheme === opt.mode;
          return (
            <button
              key={opt.mode}
              type="button"
              onClick={() => setTheme(opt.mode)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                isActive
                  ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)] shadow-sm'
                  : 'text-[var(--tx-text)] hover:bg-[var(--tx-highlight)]'
              }`}
              aria-pressed={isActive}
              title={`Switch to ${opt.label} mode`}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  // Compact header toggle: directly switches between Light and Dark mode, persisting in localStorage
  const toggleLightDark = () => {
    setTheme(actualTheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <button
      type="button"
      onClick={toggleLightDark}
      className={`px-2.5 py-1.5 rounded-xl bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] transition-all flex items-center justify-center gap-1.5 font-bold text-xs cursor-pointer ${
        size === 'sm' ? 'h-8' : 'h-9'
      } ${className}`}
      aria-label={`Current theme is ${actualTheme}. Click to switch to ${actualTheme === 'dark' ? 'light' : 'dark'} mode.`}
      title={`Theme: ${actualTheme.toUpperCase()} (Click to toggle)`}
      data-testid="header-theme-toggle"
    >
      {actualTheme === 'dark' ? (
        <>
          <Sun className="w-4 h-4 text-[var(--tx-warning)]" />
          <span className="hidden sm:inline">Light</span>
        </>
      ) : (
        <>
          <Moon className="w-4 h-4 text-[var(--tx-cta)]" />
          <span className="hidden sm:inline">Dark</span>
        </>
      )}
    </button>
  );
};
export default ThemeToggle;
