import Image from 'next/image'
import Link from 'next/link'
import { footballDataConfigured, getStandings, SUPPORTED_COMPETITIONS } from '@/lib/footballData'
import ConnectDataNotice from '@/components/ConnectDataNotice'
import FetchError from '@/components/football/FetchError'

export default async function TeamsIndexPage() {
  if (!footballDataConfigured()) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <ConnectDataNotice />
      </div>
    )
  }

  const results = await Promise.all(SUPPORTED_COMPETITIONS.map((c) => getStandings(c.code)))
  const errors = results.map((r) => r.error).filter((e): e is string => !!e)

  const byTeamId = new Map<number, { id: number; name: string; crest: string | null }>()
  for (const { rows } of results) {
    for (const row of rows) {
      if (!byTeamId.has(row.team.id)) byTeamId.set(row.team.id, row.team)
    }
  }
  const teams = Array.from(byTeamId.values()).sort((a, b) => a.name.localeCompare(b.name))

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Teams</h1>
      <p className="mt-1 text-sm text-muted">
        Every club across the Premier League, La Liga and the Champions League.
      </p>

      {errors[0] && (
        <div className="mt-6">
          <FetchError message={errors[0]} />
        </div>
      )}

      {teams.length === 0 ? (
        <p className="mt-8 py-10 text-center text-sm text-muted">No teams to show right now.</p>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {teams.map((team) => (
            <Link
              key={team.id}
              href={`/teams/${team.id}`}
              className="flex items-center gap-3 rounded-card border border-line bg-panel p-3 transition hover:border-accent/50"
            >
              {team.crest ? (
                <Image src={team.crest} alt="" width={28} height={28} className="h-7 w-7 shrink-0 object-contain" unoptimized />
              ) : (
                <div className="h-7 w-7 shrink-0 rounded-full bg-raised" />
              )}
              <span className="truncate text-sm text-ink">{team.name}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
