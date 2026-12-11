import React from 'react';
import { XAIWaterfallItem } from '../../types';

interface WaterfallChartProps {
  items: XAIWaterfallItem[];
  finalScore: number;
}

export const WaterfallChart: React.FC<WaterfallChartProps> = ({ items, finalScore }) => {
  return (
    <div className="flex flex-col gap-3 w-full">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1 mb-1 text-xs font-bold text-[var(--tx-muted)]">
        <span>FACTOR &amp; MODALITY</span>
        <span className="hidden sm:inline">IMPACT / RUNNING SCORE</span>
      </div>

      {items.map((item, idx) => {
        const isBase = item.category === 'Baseline';
        const isPenalty = item.impact_value < 0;

        return (
          <div
            key={idx}
            className="p-3 sm:px-3.5 sm:py-2.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex flex-col gap-2 transition-colors hover:bg-[var(--tx-highlight)]"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3">
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span
                  className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${
                    isBase
                      ? 'bg-[var(--tx-highlight)] border border-[var(--tx-border)]'
                      : isPenalty
                      ? 'bg-[var(--tx-cta)]'
                      : 'bg-[var(--tx-warning)]'
                  }`}
                />
                <span className="font-bold text-[var(--tx-text)] text-xs sm:text-sm break-words">
                  {item.factor_name}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--tx-surface)] text-[var(--tx-text)] border border-[var(--tx-border)] font-semibold shrink-0">
                  {item.category}
                </span>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 pl-4 sm:pl-0">
                <span
                  className={`font-bold text-xs sm:text-sm font-mono ${
                    isPenalty ? 'text-[var(--tx-cta)]' : 'text-[var(--tx-text)]'
                  }`}
                >
                  {item.impact_value > 0 && !isBase ? `+${item.impact_value}` : item.impact_value} pts
                </span>
                <span className="font-semibold text-xs text-[var(--tx-muted)] font-mono text-right min-w-[55px]">
                  → {item.cumulative_score.toFixed(1)}
                </span>
              </div>
            </div>

            <div className="w-full h-1.5 bg-[var(--tx-surface)] border border-[var(--tx-border)] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-400 ${
                  item.cumulative_score >= 70
                    ? 'bg-[var(--tx-highlight)]'
                    : item.cumulative_score >= 50
                    ? 'bg-[var(--tx-warning)]'
                    : 'bg-[var(--tx-cta)]'
                }`}
                style={{
                  width: `${Math.max(0, Math.min(100, item.cumulative_score))}%`
                }}
              />
            </div>

            <p className="text-[11px] text-[var(--tx-muted)] leading-relaxed m-0">
              {item.description}
            </p>
          </div>
        );
      })}

      <div className="mt-1 p-3 sm:px-4 sm:py-3 bg-[var(--tx-highlight)] rounded-xl border-2 border-[var(--tx-border)] flex items-center justify-between">
        <span className="font-bold text-[var(--tx-text)] text-xs sm:text-sm">
          Final Digital Trust Score
        </span>
        <span className="font-extrabold text-base sm:text-lg text-[var(--tx-text)] font-mono">
          {finalScore.toFixed(1)} / 100
        </span>
      </div>
    </div>
  );
};
