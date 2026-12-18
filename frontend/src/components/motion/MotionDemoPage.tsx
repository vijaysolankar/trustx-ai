import React, { useState } from 'react';
import { Sun, Moon, Sparkles, SlidersHorizontal } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  LiquidGlassProvider,
  MotionControlState,
  VerifyButton,
  LiquidTabs,
  LivenessUnlock,
  SplitConfirm,
  MagneticSave,
  StatusIsland,
} from './index';

const STATES: MotionControlState[] = ['idle', 'loading', 'success', 'error', 'disabled'];

/**
 * Development-only playground (/dev/motion) demonstrating every liquid-glass
 * component across all controlled states, light/dark themes, and reduced-motion fallbacks.
 */
export const MotionDemoPage: React.FC = () => {
  const { actualTheme, setTheme } = useTheme();
  const [reducedMotionOverride, setReducedMotionOverride] = useState(false);
  const [svgFilterSupported, setSvgFilterSupported] = useState(true);
  const [activeDemoTab, setActiveDemoTab] = useState<'overview' | 'cases' | 'audit'>('overview');
  const [decisionReason, setDecisionReason] = useState('Document typography and liveness verified.');
  const [lastDecision, setLastDecision] = useState<string | null>(null);

  return (
    <LiquidGlassProvider
      reducedMotion={reducedMotionOverride}
      svgFilterSupported={svgFilterSupported}
    >
      <main className="min-h-screen bg-[var(--aurora-canvas-bg)] text-[var(--tx-text)] px-4 sm:px-8 py-8 space-y-8">
        <header className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--tx-border)]">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--tx-cta)]">
              <Sparkles className="w-4 h-4" />
              <span>Dev Motion Kit Playground</span>
            </div>
            <h1 className="text-2xl font-extrabold mt-1">TrustX Liquid-Glass Micro-Interactions</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTheme(actualTheme === 'dark' ? 'light' : 'dark')}
              className="min-h-[44px] px-4 py-2 rounded-full border border-[var(--tx-border)] bg-[var(--tx-surface)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              {actualTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>Theme: {actualTheme}</span>
            </button>

            <button
              type="button"
              aria-pressed={reducedMotionOverride}
              onClick={() => setReducedMotionOverride((v) => !v)}
              className="min-h-[44px] px-4 py-2 rounded-full border border-[var(--tx-border)] bg-[var(--tx-surface)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Reduced Motion: {reducedMotionOverride ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              aria-pressed={!svgFilterSupported}
              onClick={() => setSvgFilterSupported((v) => !v)}
              className="min-h-[44px] px-4 py-2 rounded-full border border-[var(--tx-border)] bg-[var(--tx-surface)] text-xs font-bold cursor-pointer"
            >
              <span>SVG Filter: {svgFilterSupported ? 'ON' : 'Fallback'}</span>
            </button>
          </div>
        </header>

        <div className="max-w-5xl mx-auto grid grid-cols-1 gap-6">
          <section className="p-5 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface)] space-y-4">
            <h2 className="text-sm font-extrabold">1. VerifyButton (all states)</h2>
            <div className="flex flex-wrap items-start gap-4">
              {STATES.map((st) => (
                <div key={st} className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[var(--tx-muted)] block">{st}</span>
                  <VerifyButton state={st} idleLabel="Submit Verification" />
                </div>
              ))}
            </div>
          </section>

          <section className="p-5 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface)] space-y-4">
            <h2 className="text-sm font-extrabold">2. LiquidTabs (keyboard arrows / Home / End)</h2>
            <LiquidTabs
              ariaLabel="Demo section tabs"
              activeTab={activeDemoTab}
              onChange={setActiveDemoTab}
              tabs={[
                { id: 'overview', label: 'Overview' },
                { id: 'cases', label: 'Review Queue', badge: 4 },
                { id: 'audit', label: 'Audit Chain' },
              ]}
            />
          </section>

          <section className="p-5 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface)] space-y-4">
            <h2 className="text-sm font-extrabold">3. LivenessUnlock (all states)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {STATES.map((st) => (
                <div key={st} className="space-y-1.5">
                  <span className="text-[10px] font-mono uppercase text-[var(--tx-muted)] block">{st}</span>
                  <LivenessUnlock
                    state={st}
                    statusMessage={st === 'error' ? 'Glare detected; center face in even lighting.' : undefined}
                    onRetry={() => {}}
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="p-5 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface)] space-y-4">
            <h2 className="text-sm font-extrabold">4. SplitConfirm (reason + double confirm)</h2>
            <input
              type="text"
              value={decisionReason}
              onChange={(e) => setDecisionReason(e.target.value)}
              aria-label="Demo decision rationale"
              className="w-full max-w-md px-3 py-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-bg)] text-xs"
            />
            <div className="flex flex-wrap gap-4">
              {STATES.map((st) => (
                <div key={st} className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[var(--tx-muted)] block">{st}</span>
                  <SplitConfirm
                    state={st}
                    reason={decisionReason}
                    onDecide={(action) => setLastDecision(action)}
                    statusText={lastDecision ? `Recorded: ${lastDecision}` : undefined}
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="p-5 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface)] space-y-4">
            <h2 className="text-sm font-extrabold">5. MagneticSave (all states)</h2>
            <div className="flex flex-wrap gap-4">
              {STATES.map((st) => (
                <div key={st} className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[var(--tx-muted)] block">{st}</span>
                  <MagneticSave state={st} collectionTag="Draft" />
                </div>
              ))}
            </div>
          </section>

          <section className="p-5 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface)] space-y-4">
            <h2 className="text-sm font-extrabold">6. StatusIsland (all states)</h2>
            <div className="flex flex-wrap gap-4">
              {STATES.map((st) => (
                <div key={st} className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[var(--tx-muted)] block">{st}</span>
                  <StatusIsland
                    state={st}
                    progress={62}
                    message={st === 'loading' ? 'Analyzing document...' : undefined}
                    onOpenReport={st === 'success' ? () => {} : undefined}
                  />
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </LiquidGlassProvider>
  );
};

export default MotionDemoPage;
