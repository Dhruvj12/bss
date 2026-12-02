import type { Config } from 'tailwindcss';
import tailwindAnimate from 'tailwindcss-animate';

const config: Config = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        sidebar: {
          DEFAULT: 'hsl(var(--sidebar))',
          foreground: 'hsl(var(--sidebar-foreground))',
          accent: 'hsl(var(--sidebar-accent))',
        },
        /** The outline colour. Cards, buttons and inputs are drawn with it,
         *  two pixels thick, which is what makes the surface feel solid
         *  rather than faint. */
        ink: 'hsl(var(--ink))',
        /** A softer outline for dividers and rows inside a card. */
        'ink-soft': 'hsl(var(--ink-soft))',
        // BSS Brand Colors
        bss: {
          red: '#DC2626',
          'red-light': '#FEE2E2',
          'red-mid': '#FECACA',
          black: '#111111',
          green: '#16a34a',
          blue: '#2563eb',
          amber: '#d97706',
          purple: '#7c3aed',
          cyan: '#06b6d4',
        },
        stage: {
          lead: '#6b7280',
          prospect: '#8b5cf6',
          approach: '#3b82f6',
          negotiation: '#f59e0b',
          order: '#16a34a',
          collection: '#06b6d4',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      boxShadow: {
        /** The red lip under a card — the signature of the theme. */
        lip: '0 4px 0 0 hsl(var(--lip))',
        'lip-sm': '0 3px 0 0 hsl(var(--lip))',
        /** The darker lip under a button, so it reads as pressable. */
        'lip-ink': '0 3px 0 0 hsl(var(--ink))',
        'lip-deep': '0 3px 0 0 hsl(var(--lip-deep))',
      },
      maxWidth: {
        /** The reading column every page is built in. */
        page: '1180px',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        'slide-in-right': {
          from: { transform: 'translateX(100%)' },
          to: { transform: 'translateX(0)' },
        },
        'slide-out-right': {
          from: { transform: 'translateX(0)' },
          to: { transform: 'translateX(100%)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'slide-in-right': 'slide-in-right 0.2s ease-out',
        'slide-out-right': 'slide-out-right 0.2s ease-out',
        'fade-in': 'fade-in 0.15s ease-out',
      },
    },
  },
  plugins: [tailwindAnimate],
};

export default config;
