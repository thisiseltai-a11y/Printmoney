'use client'

import Link from 'next/link'
import { SITE_NAME } from '@/config/site'

// Route-scoped error boundary for everything under /admin. Without this,
// an uncaught error from an admin page or server action (e.g. a DB table
// the prediction-engine migration hasn't created yet) replaces the whole
// screen with Next's generic error page — no nav, no way out. Nesting this
// under app/admin/ instead of at the root means the surrounding root
// layout (Sidebar/Topbar/BottomNav) keeps rendering, so there's always a
// way back to the rest of the site even when something here is broken.
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-16 text-center sm:px-6">
      <Link href="/" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
        ← Back to {SITE_NAME}
      </Link>
      <h1 className="mt-6 font-grotesk text-xl font-semibold text-ink">Something went wrong in the admin dashboard</h1>
      <p className="mt-2 text-sm text-muted">{error.message || 'An unexpected error occurred.'}</p>
      <button
        onClick={reset}
        className="mt-6 rounded-sm border border-line px-4 py-2 text-sm font-semibold text-ink transition hover:border-accent/50"
      >
        Try again
      </button>
    </div>
  )
}
