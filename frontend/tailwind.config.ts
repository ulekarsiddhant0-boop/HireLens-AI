import type { Config } from 'tailwindcss'

export default {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: 'var(--canvas)',
        foreground: 'var(--text)',
        primary: 'var(--accent)',
        border: 'var(--border)',
      },
    },
  },
} satisfies Config
