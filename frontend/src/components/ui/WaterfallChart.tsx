import React from 'react';
import { XAIWaterfallItem } from '../../types';

interface WaterfallChartProps {
  items: XAIWaterfallItem[];
  finalScore: number;
}

export const WaterfallChart: React.FC<WaterfallChartProps> = ({ items, finalScore }) => {
  return (
    <div className="flex flex-col gap-3 w-full">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1 mb-1 text-xs font-semibold text-text-secondary">
        <span>FACTOR & MODALITY</span>
        <span className="hidden sm:inline">IMPACT / RUNNING SCORE</span>
      </div>

      {items.map((item, idx) => {
        const isBase = item.category === 'Baseline';
        const isPenalty = item.impact_value < 0;

        return (
          <div
            key={idx}
            className="p-3 sm:px-3.5 sm:py-2.5 rounded-xl bg-slate-800/80 border border-slate-700/80 flex flex-col gap-2 transition-colors hover:border-[#21D4FD]/40"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3">
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span
                  className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${
                    isBase ? 'bg-emerald-400' : isPenalty ? 'bg-rose-500' : 'bg-[#21D4FD]'
                  }`}
                />
                <span className="font-semibold text-white text-xs sm:text-sm break-words">
                  {item.factor_name}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700 shrink-0">
                  {item.category}
                </span>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 pl-4 sm:pl-0">
                <span
                  className={`font-bold text-xs sm:text-sm font-mono ${
                    isBase ? 'text-emerald-400' : isPenalty ? 'text-rose-400' : 'text-[#21D4FD]'
                  }`}
                >
                  {item.impact_value > 0 && !isBase ? `+${item.impact_value}` : item.impact_value} pts
                </span>
                <span className="font-semibold text-xs text-slate-400 font-mono text-right min-w-[55px]">
                  → {item.cumulative_score.toFixed(1)}
                </span>
              </div>
            </div>

            {/* Visual bar progression */}
            <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-400 ${
                  isBase
                    ? 'bg-emerald-400'
                    : item.cumulative_score >= 70
                    ? 'bg-[#21D4FD]'
                    : item.cumulative_score >= 50
                    ? 'bg-amber-400'
                    : 'bg-rose-500'
                }`}
                style={{
                  width: `${Math.max(0, Math.min(100, item.cumulative_score))}%`
                }}
              />
            </div>

            <p className="text-[11px] text-text-secondary leading-relaxed m-0">
              {item.description}
            </p>
          </div>
        );
      })}

      <div className="mt-1 p-3 sm:px-4 sm:py-3 bg-slate-900/90 rounded-xl border border-[#21D4FD]/60 flex items-center justify-between">
        <span className="font-bold text-white text-xs sm:text-sm">
          Final Digital Trust Score
        </span>
        <span className="font-extrabold text-base sm:text-lg text-[#21D4FD] font-mono">
          {finalScore.toFixed(1)} / 100
        </span>
      </div>
    </div>
  );
};
