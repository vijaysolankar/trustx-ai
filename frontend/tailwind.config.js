/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class', '[data-theme="dark"]'],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        tx: {
          bg: 'var(--tx-bg)',
          surface: 'var(--tx-surface)',
          highlight: 'var(--tx-highlight)',
          cta: 'var(--tx-cta)',
          'cta-text': 'var(--tx-cta-text)',
          warning: 'var(--tx-warning)',
          'warning-text': 'var(--tx-warning-text)',
          text: 'var(--tx-text)',
          border: 'var(--tx-border)',
          muted: 'var(--tx-muted)',
        },
        background: {
          DEFAULT: 'var(--tx-bg)',
          secondary: 'var(--tx-surface)',
          dark: 'var(--tx-bg)',
          surface: 'var(--tx-surface)',
        },
        glass: {
          DEFAULT: 'var(--tx-surface)',
          light: 'var(--tx-surface)',
          dark: 'var(--tx-surface)',
          hover: 'var(--tx-highlight)',
          active: 'var(--tx-highlight)',
          border: 'var(--tx-border)',
          borderSubtle: 'var(--tx-border)',
          borderGlow: 'var(--tx-cta)',
        },
        primary: {
          DEFAULT: 'var(--tx-cta)',
          hover: 'var(--tx-highlight)',
          glow: 'var(--tx-cta)',
        },
        trust: {
          success: 'var(--tx-highlight)',
          warning: 'var(--tx-warning)',
          danger: 'var(--tx-cta)',
          info: 'var(--tx-cta)',
        },
        text: {
          primary: 'var(--tx-text)',
          secondary: 'var(--tx-muted)',
          muted: 'var(--tx-muted)',
        },
      },
      boxShadow: {
        'glass': '0 6px 24px -4px color-mix(in srgb, var(--tx-border) 20%, transparent)',
        'glass-glow': '0 8px 28px -4px color-mix(in srgb, var(--tx-cta) 25%, transparent)',
        'glass-hover': '0 10px 32px -4px color-mix(in srgb, var(--tx-cta) 30%, transparent)',
      },
      backdropBlur: {
        'xs': '2px',
        'glass': '20px',
        'glass-heavy': '24px',
      },
      animation: {
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float': 'float 6s ease-in-out infinite',
        'shimmer': 'shimmer 2.5s infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' }
        }
      }
    },
  },
  plugins: [],
}
