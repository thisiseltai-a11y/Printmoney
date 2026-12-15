import type { Metadata } from 'next'
import { Suspense } from 'react'
import localFont from 'next/font/local'
import { Analytics } from '@vercel/analytics/next'
import Navbar from '@/components/Navbar'
import BottomNav from '@/components/BottomNav'
import Footer from '@/components/Footer'
import MetaPixel from '@/components/MetaPixel'
import ConversionTracker from '@/components/ConversionTracker'
import { getCurrentPlayer } from '@/lib/session'
import { PRIZE_AMOUNT_USD } from '@/config/site'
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
  title: `Rokade: Free weekly chess tournament. Win $${PRIZE_AMOUNT_USD}.`,
  description: `Play on Lichess, climb the leaderboard, bring your team. Rokade runs a free weekly chess arena with a $${PRIZE_AMOUNT_USD} prize for the top eligible player.`,
  keywords: 'Lichess tournament, online chess tournament, weekly chess arena, chess leaderboard, chess teams',
  openGraph: {
    title: `Rokade: Free weekly chess tournament. Win $${PRIZE_AMOUNT_USD}.`,
    description: 'Play on Lichess, climb the leaderboard, bring your team.',
    type: 'website',
    url: 'https://rokadechess.com',
  },
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'https://rokadechess.com'),
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const player = await getCurrentPlayer()

  return (
    <html lang="en" className={`${grotesk.variable} ${inter.variable}`}>
      <body className="bg-bg font-sans text-ink antialiased">
        <div className="flex min-h-screen flex-col">
          <Navbar player={player} />
          <div className="flex flex-1 flex-col pb-20 sm:pb-0">
            <main className="flex-1">{children}</main>
            <Footer />
          </div>
        </div>
        <BottomNav />
        <Analytics />
        <MetaPixel />
        <Suspense fallback={null}>
          <ConversionTracker />
        </Suspense>
      </body>
    </html>
  )
}
