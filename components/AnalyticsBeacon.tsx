'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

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

    try {
      const payload = JSON.stringify({ path: pathname, referrer: document.referrer || null })
      if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
        navigator.sendBeacon('/api/track', new Blob([payload], { type: 'application/json' }))
      } else {
        fetch('/api/track', {
          method: 'POST',
          body: payload,
          keepalive: true,
          headers: { 'Content-Type': 'application/json' },
        }).catch(() => {})
      }
    } catch {
      // best-effort — never let a tracking failure surface to the user
    }
  }, [pathname])

  return null
}
