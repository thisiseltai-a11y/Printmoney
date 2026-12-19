import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { currentSeason } from '@/lib/footballDataSync'
import { playerStatsConfigured, searchPlayers, type PlayerStatRow } from '@/lib/playerStats'
import { SHOW_CARD_EVENTS } from '@/lib/dataCapabilities'
import FetchError from '@/components/football/FetchError'
import DataGapNotice from '@/components/DataGapNotice'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Players: ${SITE_NAME}` }

const COMPETITIONS: { code: string; name: string }[] = [
  { code: 'PL', name: 'Premier League' },
  { code: 'PD', name: 'La Liga' },
  { code: 'CL', name: 'Champions League' },
]

function PlayerTable({ rows }: { rows: PlayerStatRow[] }) {
  if (rows.length === 0) {
    return <p className="py-10 text-center text-sm text-muted">No players found.</p>
  }

  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs uppercase tracking-wide text-muted/70">
          <th className="pb-2 font-medium">Player</th>
          <th className="pb-2 font-medium">Team</th>
          <th className="w-14 pb-2 text-center font-medium">Pos</th>
          <th className="w-10 pb-2 text-center font-medium">App</th>
          <th className="w-10 pb-2 text-center font-medium">Gls</th>
          {SHOW_CARD_EVENTS && (
            <>
              <th className="w-10 pb-2 text-center font-medium">YC</th>
              <th className="w-10 pb-2 text-center font-medium">RC</th>
            </>
          )}
          <th className="w-20 pb-2 text-right font-medium"></th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((p) => (
          <tr key={p.player_id}>
            <td className="py-2 text-ink">{p.player_name}</td>
            <td className="py-2">
              {p.team_id ? (
                <Link href={`/teams/${p.team_id}`} className="flex items-center gap-2 text-muted hover:text-accent">
                  {p.team_crest ? (
                    <Image src={p.team_crest} alt="" width={16} height={16} className="h-4 w-4 object-contain" unoptimized />
                  ) : (
                    <span className="h-4 w-4 rounded-full bg-raised" />
                  )}
                  <span className="truncate">{p.team_name ?? '—'}</span>
                </Link>
              ) : (
                <span className="text-muted">—</span>
              )}
            </td>
            <td className="py-2 text-center text-muted">{p.position ?? '—'}</td>
            <td className="py-2 text-center text-muted">{p.appearances}</td>
            <td className="py-2 text-center font-semibold text-ink">{p.goals}</td>
            {SHOW_CARD_EVENTS && (
              <>
                <td className="py-2 text-center text-muted">{p.yellow_cards}</td>
                <td className="py-2 text-center text-muted">{p.red_cards}</td>
              </>
            )}
            <td className="py-2 text-right">
              <Link href={`/compare?ids=${p.player_id}`} className="text-xs text-accent hover:underline">
                Compare
              </Link>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default async function PlayersPage({
  searchParams,
}: {
  searchParams: { competition?: string; q?: string }
}) {
  if (!playerStatsConfigured()) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <h1 className="font-grotesk text-2xl font-semibold text-ink">Players</h1>
        <div className="mt-6">
          <DataGapNotice
            title="Player stats aren't connected yet"
            body="This directory reads from a database of synced player stats, which isn't configured in this environment yet."
          />
        </div>
      </div>
    )
  }

  const competition = COMPETITIONS.find((c) => c.code === searchParams.competition?.toUpperCase())?.code
  const season = currentSeason()
  const { rows, error } = await searchPlayers({
    competitionCode: competition,
    season,
    query: searchParams.q,
    limit: 100,
  })

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Players</h1>
      <p className="mt-1 text-sm text-muted">
        Goals and appearances aggregated from this season&apos;s matches. Sorted by goals.
      </p>

      <form className="mt-6 flex flex-wrap items-center gap-3" method="get">
        <input
          type="text"
          name="q"
          defaultValue={searchParams.q ?? ''}
          placeholder="Search players…"
          className="field-input w-56"
        />
        <div className="flex gap-1">
          <Link
            href={`/players${searchParams.q ? `?q=${encodeURIComponent(searchParams.q)}` : ''}`}
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${
              !competition ? 'bg-accent text-white' : 'bg-raised text-muted hover:text-ink'
            }`}
          >
            All
          </Link>
          {COMPETITIONS.map((c) => {
            const params = new URLSearchParams()
            params.set('competition', c.code)
            if (searchParams.q) params.set('q', searchParams.q)
            return (
              <Link
                key={c.code}
                href={`/players?${params.toString()}`}
                className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                  competition === c.code ? 'bg-accent text-white' : 'bg-raised text-muted hover:text-ink'
                }`}
              >
                {c.code}
              </Link>
            )
          })}
        </div>
        <button type="submit" className="rounded-full bg-raised px-3 py-1.5 text-xs font-medium text-ink hover:bg-line">
          Search
        </button>
      </form>

      <section className="mt-6 rounded-card border border-line bg-panel p-5">
        {error ? (
          <FetchError message={error} />
        ) : rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">
            No stats synced yet for this season — check back once matches have been played and the sync job has run.
          </p>
        ) : (
          <PlayerTable rows={rows} />
        )}
      </section>
    </div>
  )
}
