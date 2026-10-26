import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TrustXLogo } from './TrustXLogo';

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
    // Check if user already saw the intro in this browser session
    try {
      if (sessionStorage.getItem(INTRO_STORAGE_KEY) === 'true') {
        onComplete();
        return;
      }
    } catch {}

    // Check for user accessibility preference: prefers-reduced-motion
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      try {
        sessionStorage.setItem(INTRO_STORAGE_KEY, 'true');
      } catch {}
      onComplete();
      return;
    }

    // Schedule smooth transition out after duration
    const timer = setTimeout(() => {
      handleFinish();
    }, duration);

    // Allow user to skip immediately with Escape key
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
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#030712] dark:bg-[#030712] light:bg-[#F8FAFC] select-none cursor-pointer overflow-hidden"
          role="status"
          aria-label="TrustX AI Introduction"
          data-testid="trustx-intro"
        >
          {/* Subtle Ambient Radial Glows */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-[#1687FF]/15 blur-[120px] pointer-events-none" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-[#21D4FD]/12 blur-[100px] pointer-events-none" />

          {/* Central Logo & Branding Animation Sequence */}
          <div className="flex flex-col items-center text-center px-4 relative z-10">
            {/* 1. Shield Symbol Fade & Scale */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              <TrustXLogo variant="symbol" size="xl" theme="dark" />
            </motion.div>

            {/* 2. Wordmark Reveal */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.25, ease: 'easeOut' }}
              className="mt-4 flex items-center gap-2"
            >
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                Trust<span className="text-[#21D4FD]">X</span> AI
              </h1>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#1687FF]/20 text-[#21D4FD] border border-[#21D4FD]/30">
                2.0
              </span>
            </motion.div>

            {/* 3. Cyan-to-Blue Thin Line Accent */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.4, ease: 'easeInOut' }}
              className="w-32 h-[1.5px] bg-gradient-to-r from-transparent via-[#21D4FD] to-transparent my-2.5"
            />

            {/* 4. Tagline Reveal */}
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.5, ease: 'easeOut' }}
              className="text-xs sm:text-sm font-medium text-slate-300 tracking-wider"
            >
              Digital Trust. Safer Tomorrow.
            </motion.p>
          </div>

          {/* Skip Hint */}
          <div className="absolute bottom-6 text-[10px] text-slate-400 font-mono tracking-wider opacity-60">
            Press Esc or tap to skip
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
export default TrustXIntro;
