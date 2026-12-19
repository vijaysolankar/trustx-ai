import React from 'react';
import { Compass, ArrowLeft } from 'lucide-react';
import { TrustXLogo } from '../ui/TrustXLogo';
import { Button } from '../ui/primitives';

export const NotFoundPage: React.FC<{ onGoHome: () => void }> = ({ onGoHome }) => (
  <main
    id="main-content"
    data-testid="not-found-page"
    className="min-h-[100dvh] w-full flex items-center justify-center p-6 tx-data-shell"
  >
    <div className="max-w-md w-full rounded-2xl border border-[var(--tx-border-strong)] bg-[var(--tx-surface)] p-8 text-center space-y-4 shadow-sm">
      <div className="flex justify-center">
        <TrustXLogo variant="compact" size="md" theme="auto" />
      </div>
      <div className="w-12 h-12 rounded-2xl bg-[var(--tx-highlight)] text-[var(--tx-cta)] flex items-center justify-center mx-auto">
        <Compass className="w-6 h-6" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <p className="text-xs font-mono font-bold uppercase tracking-wider text-[var(--tx-cta)]">Error 404</p>
        <h1 className="text-xl font-bold text-[var(--tx-text)]">Page not found</h1>
        <p className="text-xs text-[var(--tx-muted)] leading-relaxed">
          The page or verification link you requested does not exist or may have moved.
        </p>
      </div>
      <Button variant="primary" onClick={onGoHome} leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}>
        Return to TrustX Home
      </Button>
    </div>
  </main>
);
