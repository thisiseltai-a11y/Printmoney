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
        bg: '#121315',
        panel: '#1A1C1F',
        raised: '#222529',
        line: '#2E3135',
        ink: '#FFFFFF',
        muted: '#9BA1A8',
        lime: '#B6FF3F',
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
        lime: '0 0 24px rgba(182,255,63,0.18)',
        card: '0 1px 2px rgba(0,0,0,0.2)',
        'card-hover': '0 12px 28px -8px rgba(0,0,0,0.4)',
      },
    },
  },
  plugins: [],
}
export default config
