import React from 'react';

interface SocialLoginButtonsProps {
  onGoogleClick?: () => void;
  onMicrosoftClick?: () => void;
  googleLoading?: boolean;
  microsoftLoading?: boolean;
  disabled?: boolean;
  googleLabel?: string;
}

export function isMicrosoftLoginEnabled(): boolean {
  try {
    return (
      typeof import.meta !== 'undefined' &&
      String((import.meta as any).env?.VITE_ENABLE_MICROSOFT_LOGIN || '').toLowerCase() === 'true'
    );
  } catch {
    return false;
  }
}

const GoogleIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

const MicrosoftIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <rect x="2" y="2" width="9" height="9" fill="#F25022" />
    <rect x="13" y="2" width="9" height="9" fill="#7FBA00" />
    <rect x="2" y="13" width="9" height="9" fill="#00A4EF" />
    <rect x="13" y="13" width="9" height="9" fill="#FFB900" />
  </svg>
);

export const SocialLoginButtons: React.FC<SocialLoginButtonsProps> = ({
  onGoogleClick,
  onMicrosoftClick,
  googleLoading = false,
  microsoftLoading = false,
  disabled = false,
  googleLabel = 'Continue with Google'
}) => {
  const showMicrosoft = isMicrosoftLoginEnabled();

  return (
    <div className={showMicrosoft ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'flex flex-col gap-3'}>
      <button
        type="button"
        data-testid="google-signin-button"
        onClick={onGoogleClick}
        disabled={disabled || googleLoading || !onGoogleClick}
        className="tx-auth-social-btn w-full px-4 py-2.5 inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C33] dark:focus-visible:ring-[#5EEAD4]"
      >
        {googleLoading ? (
          <span
            className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"
            aria-hidden="true"
          />
        ) : (
          <GoogleIcon />
        )}
        <span>{googleLoading ? 'Connecting...' : googleLabel}</span>
      </button>

      {showMicrosoft && (
        <button
          type="button"
          data-testid="microsoft-signin-button"
          onClick={onMicrosoftClick}
          disabled={disabled || microsoftLoading || !onMicrosoftClick}
          className="tx-auth-social-btn w-full px-4 py-2.5 inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C33] dark:focus-visible:ring-[#5EEAD4]"
        >
          {microsoftLoading ? (
            <span
              className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"
              aria-hidden="true"
            />
          ) : (
            <MicrosoftIcon />
          )}
          <span>{microsoftLoading ? 'Connecting...' : 'Continue with Microsoft'}</span>
        </button>
      )}
    </div>
  );
};
export default SocialLoginButtons;
