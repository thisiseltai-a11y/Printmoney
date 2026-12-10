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
        bg: '#101614',
        panel: '#192220',
        raised: '#1F2A27',
        line: '#2A3532',
        ink: '#F3EEE3',
        muted: '#C9C4B6',
        amber: '#E8A33D',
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
        amber: '0 0 24px rgba(232,163,61,0.18)',
        card: '0 1px 2px rgba(0,0,0,0.2)',
        'card-hover': '0 12px 28px -8px rgba(0,0,0,0.4)',
      },
    },
  },
  plugins: [],
}
export default config
