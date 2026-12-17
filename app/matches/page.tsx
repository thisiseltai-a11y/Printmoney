import { footballDataConfigured, getMatches } from '@/lib/footballData'
import ConnectDataNotice from '@/components/ConnectDataNotice'
import FetchError from '@/components/football/FetchError'
import MatchRow from '@/components/football/MatchRow'

const COMPETITIONS = [
  { code: 'PL', name: 'Premier League' },
  { code: 'PD', name: 'La Liga' },
  { code: 'CL', name: 'Champions League' },
]

export default async function MatchAnalysisPage() {
  const configured = footballDataConfigured()

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Match Analysis</h1>
      <p className="mt-1 text-sm text-muted">Recent and upcoming fixtures across your competitions.</p>

      {!configured ? (
        <div className="mt-8">
          <ConnectDataNotice />
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {await Promise.all(
            COMPETITIONS.map(async (c) => {
              const { rows, error } = await getMatches(c.code)
              return (
                <section key={c.code} className="rounded-card border border-line bg-panel p-5">
                  <h2 className="mb-4 font-grotesk text-lg font-semibold text-ink">{c.name}</h2>
                  {error ? (
                    <FetchError message={error} />
                  ) : rows.length === 0 ? (
                    <p className="py-4 text-center text-sm text-muted">No fixtures to show right now.</p>
                  ) : (
                    <div className="divide-y divide-line">
                      {rows.slice(0, 6).map((m) => (
                        <MatchRow key={m.id} match={m} />
                      ))}
                    </div>
                  )}
                </section>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
