import type { Metadata } from 'next'
import localFont from 'next/font/local'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

// Self-hosted (not next/font/google): the build shouldn't depend on reaching
// Google's font CDN. These are the same Space Grotesk / Inter variable fonts,
// just bundled locally, latin subset, woff2.
const grotesk = localFont({
  src: './fonts/space-grotesk-variable.woff2',
  weight: '500 700',
  variable: '--font-grotesk',
  display: 'swap',
})

const inter = localFont({
  src: './fonts/inter-variable.woff2',
  weight: '400 600',
  variable: '--font-inter',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Rokade: Chess night is coming to a bar near you',
  description:
    'Rokade is bringing chess nights to bars and kava bars across South Florida. Join the waitlist to find out when a night lands near you.',
  keywords: 'chess night, chess bar, South Florida chess, Coconut Creek, Coral Springs, Boca Raton, Fort Lauderdale, Pompano Beach, West Palm Beach',
  openGraph: {
    title: 'Rokade: Chess night is coming to a bar near you',
    description: 'Chess nights at South Florida bars and kava bars. Join the waitlist.',
    type: 'website',
    url: 'https://rokadechess.com',
  },
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'https://rokadechess.com'),
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${grotesk.variable} ${inter.variable}`}>
      <body className="bg-bg font-sans text-ink antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  )
}
