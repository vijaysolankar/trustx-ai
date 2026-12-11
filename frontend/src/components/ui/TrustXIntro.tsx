import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TrustXLogo } from './TrustXLogo';
import { AmbientBackground } from './AmbientBackground';

interface TrustXIntroProps {
  onComplete: () => void;
  duration?: number;
}

const INTRO_STORAGE_KEY = 'trustx_intro_seen';

export const TrustXIntro: React.FC<TrustXIntroProps> = ({
  onComplete,
  duration = 1500
}) => {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(INTRO_STORAGE_KEY) === 'true') {
        onComplete();
        return;
      }
    } catch {}

    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      try {
        sessionStorage.setItem(INTRO_STORAGE_KEY, 'true');
      } catch {}
      onComplete();
      return;
    }

    const timer = setTimeout(() => {
      handleFinish();
    }, duration);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        handleFinish();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [duration, onComplete]);

  const handleFinish = () => {
    try {
      sessionStorage.setItem(INTRO_STORAGE_KEY, 'true');
    } catch {}
    setIsVisible(false);
    setTimeout(onComplete, 250);
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: 'easeInOut' }}
          onClick={handleFinish}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[var(--aurora-canvas-bg)] text-[var(--tx-text)] select-none cursor-pointer overflow-hidden"
          role="status"
          aria-label="TrustX AI Introduction"
          data-testid="trustx-intro"
        >
          {/* Colorful Aurora Mesh Gradient Orbs */}
          <AmbientBackground contained={true} />

          <div className="flex flex-col items-center text-center px-4 relative z-10">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              <TrustXLogo variant="symbol" size="xl" theme="auto" />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.25, ease: 'easeOut' }}
              className="mt-4 flex items-center gap-2"
            >
              <h1 className="text-2xl sm:text-3xl font-black text-[var(--tx-text)] tracking-tight">
                Trust<span className="text-[var(--tx-cta)]">X</span> AI
              </h1>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
                2.0
              </span>
            </motion.div>

            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.4, ease: 'easeInOut' }}
              className="w-32 h-[2px] bg-[var(--tx-cta)] my-2.5 rounded-full"
            />

            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.5, ease: 'easeOut' }}
              className="text-xs sm:text-sm font-medium text-[var(--tx-muted)] tracking-wider"
            >
              Digital Trust. Safer Tomorrow.
            </motion.p>
          </div>

          <div className="absolute bottom-6 text-[10px] text-[var(--tx-muted)] font-mono tracking-wider opacity-80">
            Press Esc or tap to skip
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
export default TrustXIntro;
