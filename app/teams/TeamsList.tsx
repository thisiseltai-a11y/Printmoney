'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Search } from 'lucide-react'
import type { TeamSummary, PlayerTeam } from '@/lib/teams'

interface Props {
  teams: TeamSummary[]
  myTeam: PlayerTeam | null
  loggedIn: boolean
}

export default function TeamsList({ teams, myTeam, loggedIn }: Props) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [newTeamName, setNewTeamName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const filtered = teams.filter((team) => team.name.toLowerCase().includes(query.toLowerCase()))

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await fetch('/api/teams/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newTeamName }),
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) {
      setError(data?.error ?? 'Could not create team')
      return
    }
    setNewTeamName('')
    router.refresh()
  }

  async function handleJoin(slug: string) {
    setBusy(true)
    setError(null)
    const res = await fetch('/api/teams/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug }),
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) {
      setError(data?.error ?? 'Could not join team')
      return
    }
    router.refresh()
  }

  return (
    <div>
      {!loggedIn && (
        <p className="mb-4 text-sm text-muted">
          <a href="/api/auth/lichess/login?next=/teams" className="font-medium text-lime hover:opacity-80">
            Log in with Lichess
          </a>{' '}
          to create or join a team.
        </p>
      )}

      {loggedIn && myTeam && (
        <p className="mb-4 text-sm text-muted">
          You&apos;re on{' '}
          <Link href={`/teams/${myTeam.slug}`} className="font-medium text-lime hover:opacity-80">
            {myTeam.name}
          </Link>
          .
        </p>
      )}

      {loggedIn && !myTeam && (
        <form onSubmit={handleCreate} className="mb-5 flex flex-wrap gap-2">
          <input
            value={newTeamName}
            onChange={(e) => setNewTeamName(e.target.value)}
            placeholder="New team name"
            className="field-input max-w-xs flex-1"
            maxLength={40}
          />
          <button
            type="submit"
            disabled={busy || newTeamName.trim().length < 2}
            className="rounded-sm bg-lime px-4 py-2 text-sm font-semibold text-bg transition hover:opacity-90 disabled:opacity-50"
          >
            Create team
          </button>
        </form>
      )}
      {error && <p className="mb-4 text-sm font-medium text-red-400">{error}</p>}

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
        {filtered.map((team) => (
          <div key={team.slug} className="card-lift rounded-card border border-line bg-panel p-4">
            <Link href={`/teams/${team.slug}`}>
              <p className="font-grotesk font-semibold text-ink">{team.name}</p>
              <p className="mt-1 text-sm text-muted">{team.memberCount} members</p>
              <p className="mt-1 text-sm font-semibold text-lime">{team.points} pts</p>
            </Link>
            {loggedIn && !myTeam && (
              <button
                onClick={() => handleJoin(team.slug)}
                disabled={busy}
                className="mt-3 w-full rounded-sm border border-line py-1.5 text-sm font-medium text-ink transition hover:border-lime disabled:opacity-50"
              >
                Join
              </button>
            )}
            {myTeam?.slug === team.slug && (
              <p className="mt-3 text-center text-xs font-semibold uppercase tracking-wide text-lime">Your team</p>
            )}
          </div>
        ))}
        {filtered.length === 0 && teams.length > 0 && <p className="text-sm text-muted">No teams match &quot;{query}&quot;.</p>}
        {teams.length === 0 && <p className="text-sm text-muted">No teams yet. Be the first to create one.</p>}
      </div>
    </div>
  )
}
