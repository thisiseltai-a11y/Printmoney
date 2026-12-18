'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

// `message` is a raw diagnostic string from the data layer (e.g. fdFetch in
// lib/footballData.ts) — already logged server-side via console.error at the
// source. It can contain the upstream provider's name, URL path and raw
// JSON body, so it's useful in server logs but not something to show a
// visitor. Map it to a short, honest, user-facing line instead; a 429 gets
// its own wording since "try again in a bit" is actually true for that one.
function friendlyMessage(message: string): string {
  if (/\b429\b/.test(message)) {
    return "Live data hit the provider's rate limit — this refreshes automatically, try again in a minute."
  }
  return "Couldn't load this right now."
}

export default function FetchError({ message }: { message: string }) {
  const router = useRouter()
  const [retrying, setRetrying] = useState(false)

  return (
    <div
      className="flex items-center justify-between gap-3 rounded-sm border border-red-400/30 bg-red-400/10 px-3 py-2 text-xs text-red-400"
      title={message}
    >
      <span>{friendlyMessage(message)}</span>
      <button
        type="button"
        onClick={() => {
          setRetrying(true)
          router.refresh()
          setTimeout(() => setRetrying(false), 1500)
        }}
        className="shrink-0 rounded-sm border border-red-400/30 px-2 py-1 font-semibold text-red-400 transition hover:bg-red-400/10 disabled:opacity-60"
        disabled={retrying}
      >
        {retrying ? 'Retrying…' : 'Retry'}
      </button>
    </div>
  )
}
