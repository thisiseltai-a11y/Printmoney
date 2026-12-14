'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

interface Props {
  slug: string
  loggedIn: boolean
  isMyTeam: boolean
  onAnotherTeam: boolean
}

export default function TeamActions({ slug, loggedIn, isMyTeam, onAnotherTeam }: Props) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function act(path: 'join' | 'leave') {
    setBusy(true)
    setError(null)
    const res = await fetch(`/api/teams/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: path === 'join' ? JSON.stringify({ slug }) : undefined,
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) {
      setError(data?.error ?? `Could not ${path} team`)
      return
    }
    router.refresh()
  }

  if (!loggedIn) {
    return (
      <a
        href={`/api/auth/lichess/login?next=/teams/${slug}`}
        className="mt-4 inline-block rounded-sm bg-lime px-4 py-2 text-sm font-semibold text-bg transition hover:opacity-90"
      >
        Log in with Lichess to join
      </a>
    )
  }

  return (
    <div className="mt-4">
      {isMyTeam && (
        <button
          onClick={() => act('leave')}
          disabled={busy}
          className="rounded-sm border border-line px-4 py-2 text-sm font-medium text-ink transition hover:border-red-400 hover:text-red-400 disabled:opacity-50"
        >
          Leave team
        </button>
      )}
      {!isMyTeam && !onAnotherTeam && (
        <button
          onClick={() => act('join')}
          disabled={busy}
          className="rounded-sm bg-lime px-4 py-2 text-sm font-semibold text-bg transition hover:opacity-90 disabled:opacity-50"
        >
          Join this team
        </button>
      )}
      {!isMyTeam && onAnotherTeam && <p className="text-sm text-muted">Leave your current team to join this one.</p>}
      {error && <p className="mt-2 text-sm font-medium text-red-400">{error}</p>}
    </div>
  )
}
