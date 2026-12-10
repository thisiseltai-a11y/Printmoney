import type { Metadata } from 'next'
import { Space_Grotesk, Inter } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

const grotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-grotesk',
  display: 'swap',
})

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-inter',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Rokade — Chess night is coming to a bar near you',
  description:
    'Rokade is bringing chess nights to bars and kava bars across South Florida, plus free online lessons. Join the waitlist to find out when a night lands near you.',
  keywords: 'chess night, chess bar, South Florida chess, learn chess, free chess lessons, Coconut Creek, Coral Springs, Boca Raton, Fort Lauderdale, Pompano Beach, West Palm Beach',
  openGraph: {
    title: 'Rokade — Chess night is coming to a bar near you',
    description: 'Chess nights at South Florida bars and kava bars, plus free online lessons. Join the waitlist.',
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
