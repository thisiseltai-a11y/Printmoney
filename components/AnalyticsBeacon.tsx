'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { sendTrackingBeacon } from '@/lib/trackClient'

// Fires a first-party pageview ping to /api/track on every real route
// change, for the admin-only analytics dashboard (see lib/adminAnalytics.ts).
// Deliberately minimal: sendBeacon (or fetch+keepalive as a fallback) never
// blocks navigation and is never awaited, and the `lastSent` ref guards
// against firing twice for a pathname that didn't actually change (e.g.
// React 18 Strict Mode's double-invoke in development). A tracking failure
// here can never affect the page — everything is wrapped and ignored.
export default function AnalyticsBeacon() {
  const pathname = usePathname()
  const lastSent = useRef<string | null>(null)

  useEffect(() => {
    if (lastSent.current === pathname) return
    lastSent.current = pathname

    sendTrackingBeacon({ type: 'page_view', path: pathname, referrer: document.referrer || null })
  }, [pathname])

  return null
}
