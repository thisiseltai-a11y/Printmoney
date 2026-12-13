'use client'

import { useState } from 'react'
import Link from 'next/link'
import { SAMPLE_TEAMS } from '@/lib/sampleData'

// No team backend yet (Step 4) — these buttons surface the coming feature
// rather than pretending to save a team that doesn't exist.
export default function TeamsPreview() {
  const [note, setNote] = useState<string | null>(null)
  const top3 = [...SAMPLE_TEAMS].sort((a, b) => b.points - a.points).slice(0, 3)

  return (
    <section className="mx-auto max-w-3xl px-6 py-10">
      <div className="flex items-center justify-between">
        <h2 className="font-grotesk text-2xl font-semibold text-ink">Top teams</h2>
        <Link href="/teams" className="text-sm font-medium text-lime hover:opacity-80">
          All teams →
        </Link>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {top3.map((team, i) => (
          <Link
            key={team.id}
            href={`/teams/${team.id}`}
            className="card-lift rounded-card border border-line bg-panel p-4"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">#{i + 1}</p>
            <p className="mt-1 truncate font-grotesk font-semibold text-ink">{team.name}</p>
            <p className="mt-1 text-sm text-lime">{team.points} pts</p>
          </Link>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          onClick={() => setNote('Teams launch soon — check back after the next arena.')}
          className="rounded-sm bg-lime px-5 py-2.5 text-sm font-semibold text-bg transition hover:opacity-90"
        >
          Create a team
        </button>
        <button
          onClick={() => setNote('Teams launch soon — check back after the next arena.')}
          className="rounded-sm border border-line px-5 py-2.5 text-sm font-medium text-ink transition hover:border-lime"
        >
          Join a team
        </button>
      </div>
      {note && <p className="mt-3 text-sm text-muted">{note}</p>}
    </section>
  )
}
