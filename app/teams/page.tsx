'use client'

import { useState } from 'react'
import TeamsList from './TeamsList'

export default function TeamsPage() {
  const [note, setNote] = useState<string | null>(null)

  return (
    <div className="mx-auto max-w-3xl bg-bg px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-grotesk text-3xl font-semibold text-ink">Teams</h1>
          <p className="mt-1 text-sm text-muted">Sample teams — real team creation ships in Step 4.</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setNote('Teams launch soon — check back after the next arena.')}
            className="rounded-sm bg-lime px-4 py-2 text-sm font-semibold text-bg transition hover:opacity-90"
          >
            Create a team
          </button>
          <button
            onClick={() => setNote('Teams launch soon — check back after the next arena.')}
            className="rounded-sm border border-line px-4 py-2 text-sm font-medium text-ink transition hover:border-lime"
          >
            Join a team
          </button>
        </div>
      </div>
      {note && <p className="mt-3 text-sm text-muted">{note}</p>}
      <div className="mt-6">
        <TeamsList />
      </div>
    </div>
  )
}
