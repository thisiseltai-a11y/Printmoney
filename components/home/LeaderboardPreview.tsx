import Link from 'next/link'
import { Crown } from 'lucide-react'
import Avatar from '@/components/Avatar'
import type { Player } from '@/lib/session'
import type { LeaderboardRow } from '@/lib/results'

interface Props {
  player: Player | null
  weekly: LeaderboardRow[]
}

export default function LeaderboardPreview({ player, weekly }: Props) {
  const top5 = weekly.slice(0, 5)
  const inTop5 = player ? top5.some((row) => row.username === player.lichess_username) : true

  return (
    <section className="mx-auto max-w-3xl px-6 py-10">
      <div className="flex items-center justify-between">
        <h2 className="font-grotesk text-2xl font-semibold text-ink">This week&apos;s leaderboard</h2>
        <Link href="/leaderboard" className="text-sm font-medium text-lime hover:opacity-80">
          Full leaderboard →
        </Link>
      </div>
      {top5.length === 0 ? (
        <p className="mt-5 text-sm text-muted">No finished arenas yet. Check back after this week&apos;s arena.</p>
      ) : (
        <div className="mt-5 overflow-hidden rounded-card border border-line">
          {top5.map((row) => (
            <div key={row.username} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
              <span className="w-5 text-sm font-semibold text-muted">{row.rank}</span>
              {row.rank === 1 ? <Crown className="h-4 w-4 shrink-0 text-lime" /> : <span className="w-4" />}
              <Avatar username={row.username} size={28} />
              <span className="flex-1 truncate text-sm font-medium text-ink">{row.username}</span>
              <span className="text-sm font-semibold text-ink">{row.points} pts</span>
            </div>
          ))}
          {player && !inTop5 && (
            <div className="flex items-center gap-3 border-t border-line bg-lime/10 px-4 py-3">
              <span className="w-5 text-sm font-semibold text-muted">NR</span>
              <span className="w-4" />
              <Avatar username={player.lichess_username} size={28} />
              <span className="flex-1 truncate text-sm font-medium text-lime">{player.lichess_username} (you)</span>
              <span className="text-sm font-semibold text-lime">Not yet ranked</span>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
