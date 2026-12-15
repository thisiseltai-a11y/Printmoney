'use client'

import { useEffect } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void
  }
}

// Fires the Meta Pixel's CompleteRegistration event exactly once, right
// after a brand-new player's first-ever Lichess login — the OAuth callback
// route only appends ?new_signup=1 on that first signup, never on a
// returning login, so this can't double-count a conversion. Strips the
// param from the URL immediately after so a refresh can't re-fire it.
export default function ConversionTracker() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  useEffect(() => {
    if (searchParams.get('new_signup') !== '1') return
    window.fbq?.('track', 'CompleteRegistration')

    const params = new URLSearchParams(searchParams.toString())
    params.delete('new_signup')
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname)
    // Runs once on mount — intentionally not re-checking on every
    // searchParams change, since the whole point is a single firing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return null
}
