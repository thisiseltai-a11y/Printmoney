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
        // BackYourTake brand palette — background/sidebar/elevated/border
        // tones, text, and primary blue per the brand spec.
        bg: '#0B0F17',
        panel: '#111622',
        raised: '#1C2533',
        line: '#283142',
        ink: '#F1F5F9',
        muted: '#94A3B8',
        accent: '#3478F6',
        // Status palette (dataviz skill) — fixed meaning, never themed:
        // win/good, draw/neutral is handled by `muted`, loss/critical.
        good: '#22C55E',
        critical: '#EF4444',
        // Diverging "against" pole for the goals-scored-vs-conceded chart.
        chartRed: '#eb6263',
        // Live-match indicator (badges/dots) — distinct from critical/red so
        // "live" never reads as an error state.
        live: '#F43F5E',
        // Leaderboard rank / achievement accent (gold-ish), used sparingly.
        achievement: '#EABF69',
      },
      fontFamily: {
        grotesk: ['var(--font-grotesk)', 'system-ui', 'sans-serif'],
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        sm: '6px',
        card: '14px',
      },
      boxShadow: {
        accent: '0 0 24px rgba(52,120,246,0.18)',
        card: '0 1px 2px rgba(0,0,0,0.2)',
        'card-hover': '0 12px 28px -8px rgba(0,0,0,0.4)',
      },
    },
  },
  plugins: [],
}
export default config
