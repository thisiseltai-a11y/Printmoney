'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { sendTrackingBeacon } from '@/lib/trackClient'

// Measures active engagement time per page — not simply how long a tab is
// left open. A tick only counts toward the total when the tab is visible
// AND the visitor has interacted (mouse, keyboard, scroll, touch) within
// the last IDLE_THRESHOLD_MS; an open-but-ignored background tab, or a
// visible-but-abandoned one, accumulates nothing. Flushed as a lightweight
// 'engagement' ping (see app/api/track/route.ts) whenever the path
// changes, the tab is hidden, or the page is about to unload — never on a
// fixed timer alone, so a single long-lived session doesn't spam writes.
const TICK_MS = 5_000
const IDLE_THRESHOLD_MS = 60_000
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'] as const

export default function EngagementTracker() {
  const pathname = usePathname()
  const activeSecondsRef = useRef(0)
  const lastActivityRef = useRef(Date.now())
  const pathRef = useRef(pathname)

  useEffect(() => {
    const markActive = () => {
      lastActivityRef.current = Date.now()
    }
    const flush = () => {
      const seconds = activeSecondsRef.current
      activeSecondsRef.current = 0
      if (seconds > 0) sendTrackingBeacon({ type: 'engagement', path: pathRef.current, engagedSeconds: seconds })
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush()
      else markActive()
    }

    ACTIVITY_EVENTS.forEach((event) => window.addEventListener(event, markActive, { passive: true }))
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', flush)

    const interval = setInterval(() => {
      const isVisible = document.visibilityState === 'visible'
      const isActive = Date.now() - lastActivityRef.current < IDLE_THRESHOLD_MS
      if (isVisible && isActive) activeSecondsRef.current += TICK_MS / 1000
    }, TICK_MS)

    return () => {
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, markActive))
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', flush)
      clearInterval(interval)
      flush()
    }
  }, [])

  useEffect(() => {
    if (pathRef.current === pathname) return
    const seconds = activeSecondsRef.current
    activeSecondsRef.current = 0
    if (seconds > 0) sendTrackingBeacon({ type: 'engagement', path: pathRef.current, engagedSeconds: seconds })
    pathRef.current = pathname
  }, [pathname])

  return null
}
