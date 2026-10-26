import React from 'react';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  variant?: 'default' | 'interactive' | 'panel' | 'glow-blue' | 'glow-cyan' | 'glow-purple';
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
      case 'glow-blue':
        return 'glass-card shadow-glass-glow border-[rgba(22,135,255,0.35)]';
      case 'glow-cyan':
        return 'glass-card shadow-glass-hover border-[rgba(33,212,253,0.35)]';
      case 'glow-purple':
        return 'glass-card shadow-neon-purple border-[rgba(121,101,255,0.35)]';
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
