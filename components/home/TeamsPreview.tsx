import Link from 'next/link'
import { getAllTeamsWithPoints } from '@/lib/teams'

export default async function TeamsPreview() {
  const top3 = (await getAllTeamsWithPoints()).slice(0, 3)

  return (
    <section className="mx-auto max-w-3xl px-6 py-10">
      <div className="flex items-center justify-between">
        <h2 className="font-grotesk text-2xl font-semibold text-ink">Top teams</h2>
        <Link href="/teams" className="text-sm font-medium text-lime hover:opacity-80">
          All teams →
        </Link>
      </div>
      {top3.length === 0 ? (
        <p className="mt-5 text-sm text-muted">
          No teams yet.{' '}
          <Link href="/teams" className="font-medium text-lime hover:opacity-80">
            Create the first one
          </Link>
          .
        </p>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {top3.map((team, i) => (
            <Link
              key={team.slug}
              href={`/teams/${team.slug}`}
              className="card-lift rounded-card border border-line bg-panel p-4"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">#{i + 1}</p>
              <p className="mt-1 truncate font-grotesk font-semibold text-ink">{team.name}</p>
              <p className="mt-1 text-sm text-lime">{team.points} pts</p>
            </Link>
          ))}
        </div>
      )}
      <div className="mt-5">
        <Link
          href="/teams"
          className="inline-block rounded-sm bg-lime px-5 py-2.5 text-sm font-semibold text-bg transition hover:opacity-90"
        >
          Create or join a team
        </Link>
      </div>
    </section>
  )
}
