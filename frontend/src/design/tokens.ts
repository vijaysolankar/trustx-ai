/**
 * TrustX AI — Design System Tokens (WCAG 2.2 AA Verified)
 *
 * Single restrained brand palette (Indigo) + neutral Slate scale + semantic status tokens.
 * Follows an 8-pt spacing scale, predictable type scale, and flat crisp data surfaces.
 */

export const SPACING_SCALE = {
  0: '0px',
  1: '4px',
  2: '8px',
  3: '12px',
  4: '16px',
  6: '24px',
  8: '32px',
  10: '40px',
  12: '48px',
  16: '64px',
} as const;

export const RADIUS_SCALE = {
  sm: '6px',
  md: '8px',
  lg: '12px',
  xl: '16px',
  '2xl': '20px',
  full: '9999px',
} as const;

export const TYPE_SCALE = {
  xs: { size: '0.75rem', lineHeight: '1.125rem' },
  sm: { size: '0.875rem', lineHeight: '1.25rem' },
  base: { size: '1rem', lineHeight: '1.5rem' },
  lg: { size: '1.125rem', lineHeight: '1.625rem' },
  xl: { size: '1.25rem', lineHeight: '1.75rem' },
  '2xl': { size: '1.5rem', lineHeight: '2rem' },
  '3xl': { size: '1.875rem', lineHeight: '2.25rem' },
} as const;

export const ELEVATION_SCALE = {
  flat: 'none',
  subtle: '0 1px 2px 0 rgba(15, 23, 42, 0.05)',
  card: '0 1px 3px 0 rgba(15, 23, 42, 0.08), 0 1px 2px -1px rgba(15, 23, 42, 0.04)',
  overlay: '0 16px 32px -12px rgba(15, 23, 42, 0.24)',
} as const;

export interface ThemeTokenSet {
  mode: 'light' | 'dark';
  bg: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  cta: string;
  ctaHover: string;
  ctaText: string;
  highlight: string;
  semantic: {
    success: { bg: string; text: string; border: string };
    warning: { bg: string; text: string; border: string };
    danger: { bg: string; text: string; border: string };
    info: { bg: string; text: string; border: string };
  };
}

export const LIGHT_THEME: ThemeTokenSet = {
  mode: 'light',
  bg: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  border: '#CBD5E1',
  borderStrong: '#64748B',
  text: '#0F172A',
  textMuted: '#475569',
  cta: '#4338CA',
  ctaHover: '#3730A3',
  ctaText: '#FFFFFF',
  highlight: '#EEF2FF',
  semantic: {
    success: { bg: '#DCFCE7', text: '#166534', border: '#15803D' },
    warning: { bg: '#FEF3C7', text: '#92400E', border: '#B45309' },
    danger: { bg: '#FEE2E2', text: '#991B1B', border: '#B91C1C' },
    info: { bg: '#E0E7FF', text: '#3730A3', border: '#4338CA' },
  },
};

export const DARK_THEME: ThemeTokenSet = {
  mode: 'dark',
  bg: '#090D16',
  surface: '#111827',
  surfaceMuted: '#1E293B',
  border: '#334155',
  borderStrong: '#64748B',
  text: '#F8FAFC',
  textMuted: '#CBD5E1',
  cta: '#4F46E5',
  ctaHover: '#4338CA',
  ctaText: '#FFFFFF',
  highlight: '#1E1B4B',
  semantic: {
    success: { bg: '#064E3B', text: '#A7F3D0', border: '#10B981' },
    warning: { bg: '#78350F', text: '#FDE68A', border: '#F59E0B' },
    danger: { bg: '#7F1D1D', text: '#FECACA', border: '#EF4444' },
    info: { bg: '#1E1B4B', text: '#C7D2FE', border: '#6366F1' },
  },
};

/** Parse 6-digit hex color to linear relative luminance (WCAG 2.2 formula). */
export function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) {
    throw new Error(`Expected 6-digit hex color, got "${hex}"`);
  }
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** Calculate WCAG contrast ratio (1.0 to 21.0) between two 6-digit hex colors. */
export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = relativeLuminance(foregroundHex);
  const l2 = relativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
