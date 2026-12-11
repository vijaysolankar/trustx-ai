import React from 'react';

export interface TrustXLogoProps {
  /**
   * 'full': Symbol + Wordmark + Tagline
   * 'compact': Symbol + Wordmark
   * 'symbol': Symbol only
   */
  variant?: 'full' | 'compact' | 'symbol';
  /**
   * 'auto': adapts to document light/dark theme
   * 'dark': dark mode colors
   * 'light': light mode colors
   */
  theme?: 'auto' | 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showTagline?: boolean;
  showSecuredBadge?: boolean;
  className?: string;
  onClick?: () => void;
  title?: string;
}

export const TrustXLogo: React.FC<TrustXLogoProps> = ({
  variant = 'compact',
  theme = 'auto',
  size = 'md',
  showTagline = variant === 'full',
  showSecuredBadge = true,
  className = '',
  onClick,
  title = 'TrustX AI — Digital Trust. Safer Tomorrow.'
}) => {
  const iconDimensions = {
    sm: { width: 28, height: 32, shieldClass: 'w-6 h-7 sm:w-7 sm:h-8' },
    md: { width: 36, height: 40, shieldClass: 'w-9 h-10' },
    lg: { width: 48, height: 54, shieldClass: 'w-12 h-14' },
    xl: { width: 64, height: 72, shieldClass: 'w-16 h-18' }
  }[size];

  const gradId = `trustx-grad-${size}-${variant}`;
  const glowId = `trustx-glow-${size}-${variant}`;

  const renderSymbol = () => (
    <div className={`relative shrink-0 flex items-center justify-center ${iconDimensions.shieldClass}`}>
      <svg
        viewBox="0 0 48 54"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${gradId}-primary`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--tx-warning)" />
            <stop offset="50%" stopColor="var(--tx-cta)" />
            <stop offset="100%" stopColor="var(--tx-border)" />
          </linearGradient>

          <linearGradient id={`${gradId}-inner`} x1="24" y1="2" x2="24" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--tx-surface)" />
            <stop offset="100%" stopColor="var(--tx-bg)" />
          </linearGradient>

          <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="0.6" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Outer Shield Boundary */}
        <path
          d="M24 2.5L7 8.8V23.5C7 35.8 14.3 47.1 24 51.5C33.7 47.1 41 35.8 41 23.5V8.8L24 2.5Z"
          fill={`url(#${gradId}-inner)`}
          stroke={`url(#${gradId}-primary)`}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Inner Shield Halo Accent */}
        <path
          d="M24 7L11 12.2V23.5C11 33.4 16.6 42.6 24 46.5C31.4 42.6 37 33.4 37 23.5V12.2L24 7Z"
          stroke="var(--tx-cta)"
          strokeWidth="0.9"
          strokeOpacity="0.45"
          strokeDasharray="2 2"
        />

        {/* Fingerprint / Identity Verification Arcs Inside Shield */}
        <path
          d="M17 24C17 19.8 20.1 16.5 24 16.5C27.9 16.5 31 19.8 31 24C31 29 27.5 33 24 35.5"
          stroke="var(--tx-cta)"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <path
          d="M20 25C20 22.5 21.8 20.5 24 20.5C26.2 20.5 28 22.5 28 25C28 28.5 25.5 31 24 32.5"
          stroke="var(--tx-warning)"
          strokeWidth="1.7"
          strokeLinecap="round"
          filter={`url(#${glowId})`}
        />

        {/* Core Biometric Verification Target / Stylized Central X */}
        <path
          d="M21.5 22.5L26.5 27.5M26.5 22.5L21.5 27.5"
          stroke="var(--tx-text)"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Lower Authentication Node Pulse */}
        <circle cx="24" cy="41" r="2.2" fill="var(--tx-cta)" />
        <circle cx="24" cy="41" r="4.2" stroke="var(--tx-cta)" strokeWidth="0.9" strokeOpacity="0.5" />
      </svg>
    </div>
  );

  if (variant === 'symbol') {
    return (
      <div
        className={`inline-flex items-center justify-center ${className}`}
        onClick={onClick}
        title={title}
        role={onClick ? 'button' : 'img'}
        aria-label={title}
        data-testid="trustx-logo"
        tabIndex={onClick ? 0 : undefined}
      >
        {renderSymbol()}
      </div>
    );
  }

  const textClasses = {
    dark: {
      brand: 'text-[#F8FAFC]',
      x: 'text-[#A78BFA]',
      badgeBg: 'bg-[#7C3AED] text-white border-[#C4B5FD]/40',
      tagline: 'text-[#CBD5E1]'
    },
    light: {
      brand: 'text-[#0F172A]',
      x: 'text-[#6366F1]',
      badgeBg: 'bg-[#EDE9FE] text-[#4338CA] border-[#C4B5FD]',
      tagline: 'text-[#475569]'
    },
    auto: {
      brand: 'text-[var(--tx-text)]',
      x: 'text-[var(--tx-cta)]',
      badgeBg: 'bg-[var(--tx-highlight)] text-[var(--tx-text)] border-[var(--tx-border)]',
      tagline: 'text-[var(--tx-muted)]'
    }
  }[theme];

  const brandTextSizes = {
    sm: 'text-sm',
    md: 'text-base sm:text-lg',
    lg: 'text-xl sm:text-2xl',
    xl: 'text-2xl sm:text-3xl'
  }[size];

  const taglineTextSizes = {
    sm: 'text-[9px]',
    md: 'text-[10px] sm:text-[11px]',
    lg: 'text-xs',
    xl: 'text-sm'
  }[size];

  return (
    <div
      className={`inline-flex items-center ${
        size === 'sm' ? 'gap-1.5 sm:gap-2' : 'gap-2.5 sm:gap-3'
      } select-none ${className}`}
      onClick={onClick}
      title={title}
      role={onClick ? 'button' : 'img'}
      aria-label={title}
      data-testid="trustx-logo"
      tabIndex={onClick ? 0 : undefined}
    >
      {renderSymbol()}

      <div className="flex flex-col justify-center min-w-0">
        <div className="flex items-center gap-1.5 leading-none min-w-0">
          <span className={`font-black tracking-tight shrink-0 ${brandTextSizes} ${textClasses.brand}`}>
            Trust<span className={textClasses.x}>X</span> AI
          </span>
          {showSecuredBadge && (
            <span
              className={`hidden min-[420px]:inline-flex px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase tracking-wider border shrink-0 ${textClasses.badgeBg}`}
            >
              Secured
            </span>
          )}
        </div>

        {showTagline && (
          <p className={`font-medium tracking-wide mt-1 leading-none ${taglineTextSizes} ${textClasses.tagline}`}>
            Digital Trust. Safer Tomorrow.
          </p>
        )}
      </div>
    </div>
  );
};
export default TrustXLogo;
