import React from 'react';
import { Sun, Moon, Laptop } from 'lucide-react';
import { useTheme, ThemeMode } from '../../context/ThemeContext';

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
  const { theme, actualTheme, setTheme, cycleTheme } = useTheme();

  if (variant === 'segmented') {
    const options: { mode: ThemeMode; label: string; icon: React.ReactNode }[] = [
      { mode: 'light', label: 'Light', icon: <Sun className="w-4 h-4" /> },
      { mode: 'dark', label: 'Dark', icon: <Moon className="w-4 h-4" /> },
      { mode: 'system', label: 'System', icon: <Laptop className="w-4 h-4" /> }
    ];

    return (
      <div
        className={`inline-flex items-center p-1 rounded-2xl bg-slate-200/80 dark:bg-[#06101F]/80 border border-slate-300 dark:border-glass-border shadow-inner ${className}`}
        role="group"
        aria-label="Color theme selection"
      >
        {options.map((opt) => {
          const isActive = theme === opt.mode;
          return (
            <button
              key={opt.mode}
              type="button"
              onClick={() => setTheme(opt.mode)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                isActive
                  ? 'bg-white dark:bg-primary/20 text-[#1687FF] dark:text-[#21D4FD] border border-slate-200 dark:border-[#21D4FD]/40 shadow-sm'
                  : 'text-slate-600 dark:text-text-secondary hover:text-slate-900 dark:hover:text-white'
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

  // Compact variant: Single button displaying current theme icon with cycle action
  return (
    <button
      type="button"
      onClick={cycleTheme}
      className={`p-2 rounded-xl glass-card-interactive transition-all flex items-center justify-center text-slate-700 dark:text-text-secondary hover:text-slate-950 dark:hover:text-white ${
        size === 'sm' ? 'w-8 h-8' : 'w-9 h-9'
      } ${className}`}
      aria-label={`Current theme is ${theme} (${actualTheme}). Click to cycle theme.`}
      title={`Theme: ${theme.toUpperCase()} (Click to toggle)`}
    >
      {actualTheme === 'dark' ? (
        <Moon className="w-4 h-4 text-[#21D4FD]" />
      ) : (
        <Sun className="w-4 h-4 text-amber-500" />
      )}
    </button>
  );
};
export default ThemeToggle;
