import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: 'class',
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // LocalHub brand palette — a light, neutral consumer-tech surface
        // (Airbnb/Linear/Stripe-grade), not the football product's dark
        // dashboard. `accent` is unchanged (#3478F6 already read as
        // "modern blue" before this pivot).
        bg: '#FFFFFF',
        panel: '#F7F8FA',
        raised: '#FFFFFF',
        line: '#E5E7EB',
        ink: '#0F172A',
        muted: '#64748B',
        accent: '#3478F6',
        accentSoft: '#EEF3FE',
        // Status palette — fixed meaning, never themed.
        good: '#16A34A',
        critical: '#DC2626',
      },
      fontFamily: {
        grotesk: ['var(--font-grotesk)', 'system-ui', 'sans-serif'],
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        sm: '8px',
        card: '16px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,23,42,0.04), 0 1px 1px rgba(15,23,42,0.03)',
        'card-hover': '0 12px 28px -8px rgba(15,23,42,0.14)',
      },
    },
  },
  plugins: [],
}
export default config
