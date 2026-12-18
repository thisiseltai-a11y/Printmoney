import type { Metadata } from 'next'
import { Suspense } from 'react'
import localFont from 'next/font/local'
import { Analytics } from '@vercel/analytics/next'
import AppShell from '@/components/layout/AppShell'
import MetaPixel from '@/components/MetaPixel'
import ConversionTracker from '@/components/ConversionTracker'
import { getCurrentUser } from '@/lib/supabase/server'
import { getUsername } from '@/lib/userProfiles'
import { currentSeason } from '@/lib/footballDataSync'
import { isAdminEmail } from '@/lib/admin'
import { SITE_NAME } from '@/config/site'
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
  title: `${SITE_NAME}: football predictions, live scores & fan community`,
  description:
    'Predict match outcomes, see what other fans think, follow live scores and discuss football with the community — free, no betting involved.',
  keywords: 'football predictions, score predictions, football community, live scores, league standings, football stats',
  openGraph: {
    title: `${SITE_NAME}: football predictions, live scores & fan community`,
    description: 'Predict match outcomes, see what other fans think, and discuss football live.',
    type: 'website',
  },
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'https://rokadechess.com'),
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()
  const username = user ? await getUsername(user.id) : null

  return (
    <html lang="en" className={`${grotesk.variable} ${inter.variable}`}>
      <body className="bg-bg font-sans text-ink antialiased">
        <AppShell userEmail={user?.email ?? null} username={username} season={currentSeason()} isAdmin={isAdminEmail(user?.email)}>
          {children}
        </AppShell>
        <Analytics />
        <MetaPixel />
        <Suspense fallback={null}>
          <ConversionTracker />
        </Suspense>
      </body>
    </html>
  )
}
