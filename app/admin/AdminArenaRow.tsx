'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { AdminArena } from '@/lib/admin'

const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-raised text-muted',
  confirmed: 'bg-lime/15 text-lime',
  paid: 'bg-lime text-bg',
}

export default function AdminArenaRow({ arena }: { arena: AdminArena }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function act(path: 'mark-paid' | 'disqualify') {
    if (path === 'disqualify' && !confirm(`Disqualify ${arena.prizeWinner} and recompute the winner for this arena?`)) return
    setBusy(true)
    setError(null)
    const res = await fetch(`/api/admin/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ arenaId: arena.id }),
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) {
      setError(data?.error ?? 'Action failed')
      return
    }
    router.refresh()
  }

  return (
    <div className="border-b border-line px-4 py-3 text-sm last:border-b-0">
      <div className="flex flex-wrap items-center gap-3">
        <span className="w-28 shrink-0 text-muted">{arena.week}</span>
        <span className="text-ink">Top: {arena.winner ?? '—'}</span>
        <span className="flex-1" />
        {arena.prizeWinner ? (
          <>
            <span className="text-ink">
              ${arena.prizeAmount} → {arena.prizeWinner}
            </span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_STYLE[arena.prizeStatus]}`}>
              {arena.prizeStatus}
            </span>
          </>
        ) : (
          <span className="text-xs text-muted">No eligible winner</span>
        )}
      </div>

      {arena.disqualified.length > 0 && (
        <p className="mt-1 text-xs text-muted">Disqualified: {arena.disqualified.join(', ')}</p>
      )}

      {arena.prizeWinner && (
        <div className="mt-2 flex flex-wrap gap-2">
          {arena.prizeStatus !== 'paid' && (
            <button
              onClick={() => act('mark-paid')}
              disabled={busy}
              className="rounded-sm bg-lime px-3 py-1.5 text-xs font-semibold text-bg transition hover:opacity-90 disabled:opacity-50"
            >
              Mark paid
            </button>
          )}
          {arena.prizeStatus !== 'paid' && (
            <button
              onClick={() => act('disqualify')}
              disabled={busy}
              className="rounded-sm border border-line px-3 py-1.5 text-xs font-medium text-ink transition hover:border-red-400 hover:text-red-400 disabled:opacity-50"
            >
              Disqualify & recompute
            </button>
          )}
        </div>
      )}
      {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}
    </div>
  )
}
