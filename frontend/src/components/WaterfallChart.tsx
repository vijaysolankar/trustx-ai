import React from 'react';
import { XAIWaterfallItem } from '../types';

interface WaterfallChartProps {
  items: XAIWaterfallItem[];
  finalScore: number;
}

export const WaterfallChart: React.FC<WaterfallChartProps> = ({ items, finalScore }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
        <span style={{ fontSize: '13px', fontWeight: 600, color: '#94a3b8' }}>FACTOR & MODALITY</span>
        <span style={{ fontSize: '13px', fontWeight: 600, color: '#94a3b8' }}>IMPACT / RUNNING SCORE</span>
      </div>

      {items.map((item, idx) => {
        const isBase = item.category === 'Baseline';
        const isPenalty = item.impact_value < 0;

        return (
          <div
            key={idx}
            style={{
              padding: '10px 14px',
              backgroundColor: '#1e293b',
              borderRadius: '8px',
              border: '1px solid #334155',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    display: 'inline-block',
                    width: '10px',
                    height: '10px',
                    borderRadius: '50%',
                    backgroundColor: isBase ? '#10b981' : isPenalty ? '#f43f5e' : '#38bdf8'
                  }}
                />
                <span style={{ fontWeight: 600, color: '#f1f5f9', fontSize: '14px' }}>
                  {item.factor_name}
                </span>
                <span
                  style={{
                    fontSize: '11px',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    backgroundColor: '#0f172a',
                    color: '#94a3b8',
                    border: '1px solid #334155'
                  }}
                >
                  {item.category}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span
                  style={{
                    fontWeight: 700,
                    fontSize: '14px',
                    color: isBase ? '#10b981' : isPenalty ? '#fb7185' : '#38bdf8'
                  }}
                >
                  {item.impact_value > 0 && !isBase ? `+${item.impact_value}` : item.impact_value} pts
                </span>
                <span
                  style={{
                    fontWeight: 600,
                    fontSize: '13px',
                    color: '#94a3b8',
                    minWidth: '55px',
                    textAlign: 'right'
                  }}
                >
                  → {item.cumulative_score.toFixed(1)}
                </span>
              </div>
            </div>

            {/* Visual bar progression */}
            <div
              style={{
                width: '100%',
                height: '6px',
                backgroundColor: '#0f172a',
                borderRadius: '3px',
                overflow: 'hidden'
              }}
            >
              <div
                style={{
                  width: `${Math.max(0, Math.min(100, item.cumulative_score))}%`,
                  height: '100%',
                  backgroundColor: isBase ? '#10b981' : item.cumulative_score >= 70 ? '#38bdf8' : item.cumulative_score >= 50 ? '#fbbf24' : '#f43f5e',
                  transition: 'width 0.4s ease'
                }}
              />
            </div>

            <p style={{ fontSize: '12px', color: '#94a3b8', margin: 0, lineHeight: '1.4' }}>
              {item.description}
            </p>
          </div>
        );
      })}

      <div
        style={{
          marginTop: '6px',
          padding: '12px 16px',
          backgroundColor: '#0f172a',
          borderRadius: '8px',
          border: '1px solid #38bdf8',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}
      >
        <span style={{ fontWeight: 700, color: '#f8fafc', fontSize: '14px' }}>
          Final Digital Trust Score
        </span>
        <span style={{ fontWeight: 800, fontSize: '18px', color: '#38bdf8' }}>
          {finalScore.toFixed(1)} / 100
        </span>
      </div>
    </div>
  );
};
