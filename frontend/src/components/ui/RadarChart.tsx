import React from 'react';
import { XAIRadarScores } from '../../types';

interface RadarChartProps {
  scores: XAIRadarScores;
  size?: number;
}

export const RadarChart: React.FC<RadarChartProps> = ({ scores, size = 320 }) => {
  const center = size / 2;
  const radius = (size / 2) - 50;

  const axes = [
    { label: 'Doc Authenticity', value: scores.document_authenticity },
    { label: 'Facial Match', value: scores.facial_consistency },
    { label: 'Liveness', value: scores.liveness_integrity },
    { label: 'Metadata', value: scores.metadata_validity },
    { label: 'Contextual Trust', value: scores.contextual_trust },
  ];

  const totalAxes = axes.length;
  const angleSlice = (Math.PI * 2) / totalAxes;

  // Grid levels (20%, 40%, 60%, 80%, 100%)
  const levels = [0.2, 0.4, 0.6, 0.8, 1.0];

  const getCoordinates = (index: number, valueRatio: number) => {
    const angle = index * angleSlice - Math.PI / 2;
    const r = radius * valueRatio;
    return {
      x: center + r * Math.cos(angle),
      y: center + r * Math.sin(angle),
    };
  };

  // Generate polygon points for actual scores
  const scorePoints = axes
    .map((axis, i) => {
      const ratio = Math.max(0.05, Math.min(1.0, axis.value / 100));
      const { x, y } = getCoordinates(i, ratio);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="w-full max-w-[280px] sm:max-w-[320px] mx-auto flex flex-col items-center justify-center">
      <svg
        viewBox={`-45 -25 ${size + 90} ${size + 50}`}
        className="w-full h-auto max-w-full overflow-visible select-none"
      >
        {/* Background Grid Circles / Polygons */}
        {levels.map((level, lvlIdx) => {
          const gridPoints = axes
            .map((_, i) => {
              const { x, y } = getCoordinates(i, level);
              return `${x},${y}`;
            })
            .join(' ');

          return (
            <polygon
              key={lvlIdx}
              points={gridPoints}
              fill="none"
              stroke="#334155"
              strokeDasharray={level < 1 ? '3,3' : 'none'}
              strokeWidth={level === 1 ? '1.5' : '1'}
            />
          );
        })}

        {/* Axis Spokes */}
        {axes.map((_, i) => {
          const { x, y } = getCoordinates(i, 1.0);
          return (
            <line
              key={i}
              x1={center}
              y1={center}
              x2={x}
              y2={y}
              stroke="#475569"
              strokeWidth="1"
            />
          );
        })}

        {/* Data Area Polygon */}
        <polygon
          points={scorePoints}
          fill="rgba(56, 189, 248, 0.25)"
          stroke="#38bdf8"
          strokeWidth="2.5"
        />

        {/* Data Points & Value Badges */}
        {axes.map((axis, i) => {
          const ratio = Math.max(0.05, Math.min(1.0, axis.value / 100));
          const { x, y } = getCoordinates(i, ratio);
          const outer = getCoordinates(i, 1.18);

          return (
            <g key={i}>
              <circle cx={x} cy={y} r="4.5" fill="#38bdf8" stroke="#0f172a" strokeWidth="2" />
              <text
                x={outer.x}
                y={outer.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#cbd5e1"
                fontSize="11"
                fontWeight="500"
              >
                {axis.label}
              </text>
              <text
                x={outer.x}
                y={outer.y + 13}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#38bdf8"
                fontSize="11"
                fontWeight="700"
              >
                {Math.round(axis.value)}%
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
