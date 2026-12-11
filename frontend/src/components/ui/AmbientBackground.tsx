import React from 'react';

interface AmbientBackgroundProps {
  /**
   * When true, positions the backdrop relative to its parent container
   * (e.g. inside the simulated mobile device frame) rather than fixed to the viewport.
   */
  contained?: boolean;
  className?: string;
}

/**
 * Full-screen colorful blurred Aurora / Mesh Gradient ambient backdrop.
 * Uses GPU-composited radial orbs in lavender, purple, electric blue,
 * cyan, turquoise, soft pink, violet, and subtle peach.
 * Non-interactive (pointer-events: none) and scaled down on mobile viewports.
 */
export const AmbientBackground: React.FC<AmbientBackgroundProps> = ({
  contained = false,
  className = ''
}) => {
  return (
    <div
      aria-hidden="true"
      data-testid="ambient-background"
      className={`aurora-backdrop-layer ${contained ? 'aurora-backdrop-layer--contained' : ''} ${className}`.trim()}
    >
      {/* Upper-left: Lavender & Electric Blue */}
      <div className="aurora-orb aurora-orb-1" />
      {/* Upper-right: Cyan, Turquoise & Violet */}
      <div className="aurora-orb aurora-orb-2" />
      {/* Mid-left: Soft Pink & Lavender */}
      <div className="aurora-orb aurora-orb-3" />
      {/* Lower-left: Subtle Peach & Soft Pink */}
      <div className="aurora-orb aurora-orb-4" />
      {/* Lower-right: Violet, Electric Blue & Turquoise */}
      <div className="aurora-orb aurora-orb-5" />
      {/* Desktop center-right bridge: Cyan, Lavender & Peach */}
      {!contained && <div className="aurora-orb aurora-orb-6" />}
    </div>
  );
};

export default AmbientBackground;
