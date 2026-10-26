/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: {
          DEFAULT: 'var(--bg-dark)',
          secondary: 'var(--bg-secondary)',
          dark: 'var(--bg-page)',
          surface: 'var(--glass-surface)'
        },
        glass: {
          DEFAULT: 'var(--glass-surface)',
          light: 'rgba(30, 68, 115, 0.40)',
          dark: 'var(--glass-panel-bg)',
          hover: 'var(--glass-hover)',
          active: 'rgba(22, 135, 255, 0.20)',
          border: 'var(--glass-border)',
          borderSubtle: 'var(--glass-border-subtle)',
          borderGlow: 'rgba(33, 212, 253, 0.35)',
        },
        primary: {
          DEFAULT: '#1687FF',
          hover: '#0070eb',
          glow: 'rgba(22, 135, 255, 0.4)',
        },
        cyan: {
          DEFAULT: '#21D4FD',
          glow: 'rgba(33, 212, 253, 0.4)',
        },
        purple: {
          DEFAULT: '#7965FF',
          glow: 'rgba(121, 101, 255, 0.4)',
        },
        trust: {
          success: '#18D6A0',
          warning: '#FFB547',
          danger: '#FF5576',
          info: '#1687FF',
        },
        text: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
        }
      },
      boxShadow: {
        'glass': '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
        'glass-glow': '0 8px 32px 0 rgba(0, 0, 0, 0.37), 0 0 20px 2px rgba(22, 135, 255, 0.15)',
        'glass-hover': '0 12px 40px 0 rgba(0, 0, 0, 0.45), 0 0 25px 3px rgba(33, 212, 253, 0.2)',
        'neon-blue': '0 0 20px rgba(22, 135, 255, 0.45)',
        'neon-cyan': '0 0 20px rgba(33, 212, 253, 0.45)',
        'neon-purple': '0 0 20px rgba(121, 101, 255, 0.45)',
      },
      backdropBlur: {
        'xs': '2px',
        'glass': '16px',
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
