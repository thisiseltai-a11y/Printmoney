import { notFound } from 'next/navigation'
import { footballDataConfigured, getMatches, getStandings } from '@/lib/footballData'
import ConnectDataNotice from '@/components/ConnectDataNotice'
import FetchError from '@/components/football/FetchError'
import MatchRow from '@/components/football/MatchRow'
import StandingsTable from '@/components/football/StandingsTable'

// Mirrors components/layout/Sidebar.tsx's COMPETITIONS list.
const COMPETITION_NAMES: Record<string, string> = {
  PL: 'Premier League',
  PD: 'La Liga',
  CL: 'Champions League',
}

export default async function LeaguePage({ params }: { params: { code: string } }) {
  const code = params.code.toUpperCase()
  const name = COMPETITION_NAMES[code]
  if (!name) notFound()

  const configured = footballDataConfigured()
  const [standings, matches] = configured
    ? await Promise.all([getStandings(code), getMatches(code)])
    : [{ rows: [], error: null }, { rows: [], error: null }]

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">{name}</h1>

      {!configured ? (
        <div className="mt-8">
          <ConnectDataNotice />
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <section className="rounded-card border border-line bg-panel p-5">
            <h2 className="mb-4 font-grotesk text-lg font-semibold text-ink">Standings</h2>
            {standings.error ? <FetchError message={standings.error} /> : <StandingsTable rows={standings.rows} />}
          </section>

          <section className="rounded-card border border-line bg-panel p-5">
            <h2 className="mb-4 font-grotesk text-lg font-semibold text-ink">Fixtures</h2>
            {matches.error ? (
              <FetchError message={matches.error} />
            ) : matches.rows.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No fixtures to show right now.</p>
            ) : (
              <div className="divide-y divide-line">
                {matches.rows.slice(0, 12).map((m) => (
                  <MatchRow key={m.id} match={m} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
