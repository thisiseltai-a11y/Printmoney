import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { currentSeason } from '@/lib/footballDataSync'
import { getPlayersByIds, playerStatsConfigured, searchPlayers } from '@/lib/playerStats'
import { SHOW_CARD_EVENTS } from '@/lib/dataCapabilities'
import FetchError from '@/components/football/FetchError'
import DataGapNotice from '@/components/DataGapNotice'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Player Comparison: ${SITE_NAME}` }

const MAX_COMPARE = 4

function parseIds(raw: string | undefined): number[] {
  if (!raw) return []
  return Array.from(
    new Set(
      raw
        .split(',')
        .map((v) => Number(v.trim()))
        .filter((n) => Number.isInteger(n) && n > 0)
    )
  ).slice(0, MAX_COMPARE)
}

export default async function ComparePage({
  searchParams,
}: {
  searchParams: { ids?: string; q?: string }
}) {
  if (!playerStatsConfigured()) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <h1 className="font-grotesk text-2xl font-semibold text-ink">Player Comparison</h1>
        <div className="mt-6">
          <DataGapNotice
            title="Player stats aren't connected yet"
            body="This comparison reads from a database of synced player stats, which isn't configured in this environment yet."
          />
        </div>
      </div>
    )
  }

  const season = currentSeason()
  const ids = parseIds(searchParams.ids)
  const [{ rows: comparedPlayers, error }, searchResults] = await Promise.all([
    getPlayersByIds(ids, season),
    searchParams.q ? searchPlayers({ season, query: searchParams.q, limit: 8 }) : Promise.resolve({ rows: [], error: null }),
  ])

  // Preserve the order from the `ids` URL param, not whatever order the DB returns.
  const ordered = ids.map((id) => comparedPlayers.find((p) => p.player_id === id)).filter((p): p is NonNullable<typeof p> => !!p)

  const STATS: { key: 'appearances' | 'goals' | 'yellow_cards' | 'red_cards'; label: string }[] = [
    { key: 'appearances', label: 'Appearances' },
    { key: 'goals', label: 'Goals' },
    ...(SHOW_CARD_EVENTS
      ? [
          { key: 'yellow_cards' as const, label: 'Yellow cards' },
          { key: 'red_cards' as const, label: 'Red cards' },
        ]
      : []),
  ]

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Player Comparison</h1>
      <p className="mt-1 text-sm text-muted">
        Goals and appearances aggregated from this season&apos;s matches — up to {MAX_COMPARE} players at once.
      </p>

      <section className="mt-6 rounded-card border border-line bg-panel p-5">
        <form method="get" className="flex flex-wrap items-center gap-3">
          {ids.length > 0 && <input type="hidden" name="ids" value={ids.join(',')} />}
          <input type="text" name="q" defaultValue={searchParams.q ?? ''} placeholder="Add a player by name…" className="field-input w-64" />
          <button type="submit" className="rounded-full bg-raised px-3 py-1.5 text-xs font-medium text-ink hover:bg-line">
            Search
          </button>
        </form>

        {searchParams.q && (
          <div className="mt-3 divide-y divide-line">
            {searchResults.rows.length === 0 ? (
              <p className="py-3 text-sm text-muted">No players found for &quot;{searchParams.q}&quot;.</p>
            ) : (
              searchResults.rows.map((p) => {
                const alreadyAdded = ids.includes(p.player_id)
                const nextIds = alreadyAdded ? ids : [...ids, p.player_id].slice(0, MAX_COMPARE)
                return (
                  <div key={p.player_id} className="flex items-center justify-between py-2 text-sm">
                    <span className="text-ink">
                      {p.player_name} <span className="text-muted">· {p.team_name ?? '—'}</span>
                    </span>
                    {alreadyAdded ? (
                      <span className="text-xs text-muted">Added</span>
                    ) : ids.length >= MAX_COMPARE ? (
                      <span className="text-xs text-muted">Max {MAX_COMPARE} reached</span>
                    ) : (
                      <Link href={`/compare?ids=${nextIds.join(',')}`} className="text-xs text-accent hover:underline">
                        Add
                      </Link>
                    )}
                  </div>
                )
              })
            )}
          </div>
        )}
      </section>

      <section className="mt-6 rounded-card border border-line bg-panel p-5">
        {error ? (
          <FetchError message={error} />
        ) : ordered.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">
            Search for players above, or{' '}
            <Link href="/players" className="text-accent hover:underline">
              browse the players directory
            </Link>{' '}
            and tap &quot;Compare&quot; on anyone you want to add.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-muted/70">
                <th className="pb-3 font-medium">Stat</th>
                {ordered.map((p) => (
                  <th key={p.player_id} className="pb-3 text-center font-medium">
                    <div className="flex flex-col items-center gap-1">
                      {p.team_id ? (
                        <Link href={`/teams/${p.team_id}`} className="flex flex-col items-center gap-1 hover:text-accent">
                          {p.team_crest ? (
                            <Image src={p.team_crest} alt="" width={20} height={20} className="h-5 w-5 object-contain" unoptimized />
                          ) : (
                            <span className="h-5 w-5 rounded-full bg-raised" />
                          )}
                        </Link>
                      ) : p.team_crest ? (
                        <Image src={p.team_crest} alt="" width={20} height={20} className="h-5 w-5 object-contain" unoptimized />
                      ) : (
                        <span className="h-5 w-5 rounded-full bg-raised" />
                      )}
                      <span className="normal-case text-ink">{p.player_name}</span>
                      <Link href={`/compare?ids=${ids.filter((id) => id !== p.player_id).join(',')}`} className="normal-case text-[10px] text-muted hover:text-ink">
                        Remove
                      </Link>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {STATS.map((stat) => (
                <tr key={stat.key}>
                  <td className="py-2 text-muted">{stat.label}</td>
                  {ordered.map((p) => (
                    <td key={p.player_id} className="py-2 text-center font-semibold text-ink">
                      {p[stat.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
