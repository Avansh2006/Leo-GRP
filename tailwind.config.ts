import type { Config } from 'tailwindcss'

// Colors come from CSS variables (app/globals.css) so dark/light mode and the accent picker
// change every token at once. Values are "R G B" triplets so opacity modifiers (bg-primary/10) work.
const v = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: v('background'),
        surface: {
          DEFAULT: v('background'),
          dim: v('surface-dim'),
          bright: v('surface-bright'),
          variant: v('surface-highest'),
          'container-lowest': v('surface-lowest'),
          'container-low': v('surface-low'),
          container: v('surface'),
          'container-high': v('surface-high'),
          'container-highest': v('surface-highest'),
        },
        'on-surface': {
          DEFAULT: v('on-surface'),
          variant: v('on-surface-variant'),
        },
        'outline-variant': v('outline-variant'),
        outline: {
          DEFAULT: v('outline'),
          variant: v('outline-variant'),
        },
        primary: {
          DEFAULT: v('primary'),
          container: v('primary-strong'),
        },
        'on-primary': {
          DEFAULT: v('on-primary'),
          container: v('on-primary'),
        },
        secondary: {
          DEFAULT: v('success'),
          container: v('success-strong'),
        },
        'on-secondary': {
          DEFAULT: v('on-success'),
          container: v('on-success'),
        },
        tertiary: {
          DEFAULT: v('warning'),
          container: v('warning-strong'),
        },
        'on-tertiary': {
          DEFAULT: v('on-warning'),
          container: v('on-warning'),
        },
        error: {
          DEFAULT: v('danger'),
          container: v('danger-strong'),
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'JetBrains Mono', 'Menlo', 'Consolas', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '0.5rem',
        md: '0.625rem',
        lg: '0.75rem',
        xl: '1rem',
      },
      boxShadow: {
        card: '0 1px 0 0 rgb(255 255 255 / 0.04) inset, 0 12px 32px -16px rgb(0 0 0 / 0.55)',
        pop: '0 1px 0 0 rgb(255 255 255 / 0.06) inset, 0 24px 64px -24px rgb(0 0 0 / 0.7)',
        glow: '0 0 0 1px rgb(var(--c-primary) / 0.35), 0 0 24px -4px rgb(var(--c-primary) / 0.45)',
      },
      keyframes: {
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        rise: { from: { opacity: '0', transform: 'translateY(6px) scale(0.99)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: {
        fadeIn: 'fadeIn 160ms ease-out',
        rise: 'rise 200ms cubic-bezier(0.2, 0.8, 0.2, 1)',
      },
    },
  },
  plugins: [],
}

export default config
