import Link from 'next/link'
import { footballDataConfigured, getMatches, getStandings } from '@/lib/footballData'
import ConnectDataNotice from '@/components/ConnectDataNotice'
import FetchError from '@/components/football/FetchError'
import MatchRow from '@/components/football/MatchRow'
import StandingsTable from '@/components/football/StandingsTable'

const FEATURED_COMPETITION = { code: 'PL', name: 'Premier League' }

export default async function HomePage() {
  const configured = footballDataConfigured()
  const [matches, standings] = configured
    ? await Promise.all([getMatches(FEATURED_COMPETITION.code), getStandings(FEATURED_COMPETITION.code)])
    : [{ rows: [], error: null }, { rows: [], error: null }]

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="font-grotesk text-2xl font-semibold text-ink">Overview</h1>
        <p className="mt-1 text-sm text-muted">Live scores, standings and fixtures across Europe&apos;s top leagues.</p>
      </div>

      {!configured ? (
        <ConnectDataNotice />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <section className="rounded-card border border-line bg-panel p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-grotesk text-lg font-semibold text-ink">Fixtures</h2>
              <Link href={`/leagues/${FEATURED_COMPETITION.code}`} className="text-sm font-medium text-accent hover:underline">
                {FEATURED_COMPETITION.name} →
              </Link>
            </div>
            {matches.error ? (
              <FetchError message={matches.error} />
            ) : matches.rows.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No fixtures to show right now.</p>
            ) : (
              <div className="divide-y divide-line">
                {matches.rows.slice(0, 8).map((m) => (
                  <MatchRow key={m.id} match={m} />
                ))}
              </div>
            )}
          </section>

          <section className="rounded-card border border-line bg-panel p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-grotesk text-lg font-semibold text-ink">{FEATURED_COMPETITION.name} standings</h2>
              <Link href={`/leagues/${FEATURED_COMPETITION.code}`} className="text-sm font-medium text-accent hover:underline">
                Full table →
              </Link>
            </div>
            {standings.error ? <FetchError message={standings.error} /> : <StandingsTable rows={standings.rows.slice(0, 8)} />}
          </section>
        </div>
      )}
    </div>
  )
}
