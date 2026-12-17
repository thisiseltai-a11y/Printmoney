import Image from 'next/image'
import { notFound } from 'next/navigation'
import { footballDataConfigured, getTeam, getTeamMatches } from '@/lib/footballData'
import ConnectDataNotice from '@/components/ConnectDataNotice'
import MatchRow from '@/components/football/MatchRow'

export default async function TeamPage({ params }: { params: { id: string } }) {
  if (!footballDataConfigured()) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <ConnectDataNotice />
      </div>
    )
  }

  const [team, matches] = await Promise.all([getTeam(params.id), getTeamMatches(params.id)])
  if (!team) notFound()

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-4">
        {team.crest ? (
          <Image src={team.crest} alt="" width={56} height={56} className="h-14 w-14 object-contain" unoptimized />
        ) : (
          <div className="h-14 w-14 rounded-full bg-raised" />
        )}
        <div>
          <h1 className="font-grotesk text-2xl font-semibold text-ink">{team.name}</h1>
          <p className="text-sm text-muted">
            {team.venue ?? 'Venue unknown'}
            {team.founded ? ` · Founded ${team.founded}` : ''}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-card border border-line bg-panel p-5">
          <h2 className="mb-4 font-grotesk text-lg font-semibold text-ink">Recent & upcoming</h2>
          {matches.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No fixtures to show right now.</p>
          ) : (
            <div className="divide-y divide-line">
              {matches.map((m) => (
                <MatchRow key={m.id} match={m} />
              ))}
            </div>
          )}
        </section>

        <section className="rounded-card border border-line bg-panel p-5">
          <h2 className="mb-4 font-grotesk text-lg font-semibold text-ink">Squad</h2>
          {team.squad.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Squad list unavailable.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-line overflow-y-auto">
              {team.squad.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="text-ink">{p.name}</span>
                  <span className="text-xs text-muted">{p.position ?? '—'}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
