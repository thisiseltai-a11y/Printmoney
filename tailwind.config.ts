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
        bg: '#0B0E14',
        panel: '#121622',
        raised: '#1A1F2E',
        line: '#262C3D',
        ink: '#FFFFFF',
        muted: '#8891A5',
        accent: '#3B82F6',
        // Status palette (dataviz skill) — fixed meaning, never themed:
        // win/good, draw/neutral is handled by `muted`, loss/critical.
        good: '#0aac23',
        critical: '#dc3c3d',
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
        accent: '0 0 24px rgba(59,130,246,0.18)',
        card: '0 1px 2px rgba(0,0,0,0.2)',
        'card-hover': '0 12px 28px -8px rgba(0,0,0,0.4)',
      },
    },
  },
  plugins: [],
}
export default config
