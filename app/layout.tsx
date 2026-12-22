import type { Metadata, Viewport } from 'next'
import { Suspense } from 'react'
import localFont from 'next/font/local'
import { Analytics } from '@vercel/analytics/next'
import AppShell from '@/components/layout/AppShell'
import MetaPixel from '@/components/MetaPixel'
import ConversionTracker from '@/components/ConversionTracker'
import AnalyticsBeacon from '@/components/AnalyticsBeacon'
import EngagementTracker from '@/components/EngagementTracker'
import { getCurrentUser } from '@/lib/supabase/server'
import { getUsername } from '@/lib/userProfiles'
import { getBusinessProfileByUserId } from '@/lib/businesses'
import { isAdminEmail } from '@/lib/admin'
import { SITE_NAME, SITE_URL, SITE_DESCRIPTION } from '@/config/site'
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
  title: `${SITE_NAME} — Find trusted cleaning help near you`,
  description: SITE_DESCRIPTION,
  keywords: 'house cleaning, cleaning services, local cleaning businesses, book a cleaner, cleaning near me',
  openGraph: {
    siteName: SITE_NAME,
    title: `${SITE_NAME} — Find trusted cleaning help near you`,
    description: SITE_DESCRIPTION,
    type: 'website',
  },
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || SITE_URL),
}

// viewportFit: 'cover' lets the page draw under the iOS home-indicator
// area so env(safe-area-inset-*) resolves to a real value there — without
// it, the fixed bottom nav would have nothing to pad against.
export const viewport: Viewport = {
  viewportFit: 'cover',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()
  const [username, business] = user
    ? await Promise.all([getUsername(user.id), getBusinessProfileByUserId(user.id)])
    : [null, null]

  return (
    <html lang="en" className={`${grotesk.variable} ${inter.variable}`}>
      <body className="bg-bg font-sans text-ink antialiased">
        <AppShell
          userEmail={user?.email ?? null}
          username={username}
          isAdmin={isAdminEmail(user?.email)}
          isBusiness={!!business}
        >
          {children}
        </AppShell>
        <Analytics />
        <MetaPixel />
        <AnalyticsBeacon />
        <EngagementTracker />
        <Suspense fallback={null}>
          <ConversionTracker />
        </Suspense>
      </body>
    </html>
  )
}
