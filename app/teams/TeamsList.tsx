'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Search } from 'lucide-react'
import { SAMPLE_TEAMS } from '@/lib/sampleData'

export default function TeamsList() {
  const [query, setQuery] = useState('')
  const teams = [...SAMPLE_TEAMS]
    .sort((a, b) => b.points - a.points)
    .filter((team) => team.name.toLowerCase().includes(query.toLowerCase()))

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search teams"
          className="field-input pl-10"
        />
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {teams.map((team) => (
          <Link key={team.id} href={`/teams/${team.id}`} className="card-lift rounded-card border border-line bg-panel p-4">
            <p className="font-grotesk font-semibold text-ink">{team.name}</p>
            <p className="mt-1 text-sm text-muted">{team.members.length} members</p>
            <p className="mt-1 text-sm font-semibold text-lime">{team.points} pts</p>
          </Link>
        ))}
        {teams.length === 0 && <p className="text-sm text-muted">No teams match &quot;{query}&quot;.</p>}
      </div>
    </div>
  )
}
