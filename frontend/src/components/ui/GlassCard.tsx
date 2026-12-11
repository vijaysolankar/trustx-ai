import React from 'react';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  variant?: 'default' | 'interactive' | 'panel' | 'navy' | 'glow-blue' | 'glow-cyan' | 'glow-purple';
  className?: string;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  variant = 'default',
  className = '',
  ...props
}) => {
  const getVariantClasses = () => {
    switch (variant) {
      case 'interactive':
        return 'glass-card-interactive cursor-pointer';
      case 'panel':
        return 'glass-panel';
      case 'navy':
        return 'glass-navy';
      case 'glow-blue':
      case 'glow-cyan':
      case 'glow-purple':
        return 'glass-card border-[var(--tx-cta)] shadow-glass-glow';
      default:
        return 'glass-card';
    }
  };

  return (
    <div
      className={`rounded-2xl transition-all duration-200 ${getVariantClasses()} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
