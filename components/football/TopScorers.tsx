import Image from 'next/image'
import Link from 'next/link'
import type { PlayerStatRow } from '@/lib/playerStats'

export default function TopScorers({ rows }: { rows: PlayerStatRow[] }) {
  if (rows.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">No stats synced yet for this competition.</p>
  }

  return (
    <ul className="divide-y divide-line">
      {rows.map((p) => (
        <li key={p.player_id} className="flex items-center justify-between py-2.5">
          <Link href={`/compare?ids=${p.player_id}`} className="flex min-w-0 items-center gap-3 hover:text-accent">
            {p.team_crest ? (
              <Image src={p.team_crest} alt="" width={24} height={24} className="h-6 w-6 shrink-0 object-contain" unoptimized />
            ) : (
              <div className="h-6 w-6 shrink-0 rounded-full bg-raised" />
            )}
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-ink">{p.player_name}</span>
              <span className="block truncate text-xs text-muted">
                {p.team_name ?? '—'} · {p.position ?? '—'}
              </span>
            </span>
          </Link>
          <span className="shrink-0 text-right text-sm font-semibold text-ink">
            {p.goals} <span className="font-normal text-muted">gls</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
