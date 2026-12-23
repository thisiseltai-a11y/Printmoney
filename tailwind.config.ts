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
        // Naboroo brand palette — a light, neutral consumer-tech surface
        // (Airbnb/Linear/Stripe-grade) with green as the strategic accent.
        // Keep backgrounds/panels neutral; reach for `accent`/`accentSoft`
        // only for primary actions, selected states and brand elements —
        // don't hardcode other green shades in components.
        bg: '#FAFAF7',
        panel: '#F7F8FA',
        raised: '#FFFFFF',
        line: '#E2E8E5',
        ink: '#172B24',
        muted: '#64748B',
        accent: '#167A52',
        accentHover: '#126644',
        accentDark: '#153B30',
        accentSoft: '#E8F5ED',
        // Status palette — fixed meaning, never themed. `good` intentionally
        // stays a distinct green from `accent` so a status color never
        // reads as a brand action.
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
