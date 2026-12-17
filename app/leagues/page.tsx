import Link from 'next/link'
import { Trophy } from 'lucide-react'
import { SUPPORTED_COMPETITIONS } from '@/lib/footballData'

export default function LeaguesIndexPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Leagues</h1>
      <p className="mt-1 text-sm text-muted">Standings and fixtures for each competition we track.</p>

      <div className="mt-6 space-y-3">
        {SUPPORTED_COMPETITIONS.map((c) => (
          <Link
            key={c.code}
            href={`/leagues/${c.code}`}
            className="flex items-center gap-3 rounded-card border border-line bg-panel p-4 transition hover:border-accent/50"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-raised text-accent">
              <Trophy className="h-4 w-4" />
            </div>
            <span className="text-sm font-medium text-ink">{c.name}</span>
          </Link>
        ))}
      </div>
    </div>
  )
}
