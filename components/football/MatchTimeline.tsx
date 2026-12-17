import Link from 'next/link'
import type { ReactNode } from 'react'
import type { Match } from '@/lib/footballData'

interface TimelineEvent {
  minute: number
  isHome: boolean
  icon: string
  label: ReactNode
}

function PlayerLink({ id, name }: { id?: number; name?: string }) {
  if (!id || !name) return <span>Unknown player</span>
  return (
    <Link href={`/compare?ids=${id}`} className="hover:text-accent">
      {name}
    </Link>
  )
}

export default function MatchTimeline({ match }: { match: Match }) {
  const events: TimelineEvent[] = []

  for (const g of match.goals ?? []) {
    if (g.minute === null) continue
    events.push({
      minute: g.minute,
      isHome: g.team?.id === match.homeTeam.id,
      icon: g.type === 'OWN' ? '⚽ OG' : g.type === 'PENALTY' ? '⚽ Pen' : '⚽',
      label: <PlayerLink id={g.scorer?.id} name={g.scorer?.name} />,
    })
  }

  for (const b of match.bookings ?? []) {
    if (b.minute === null) continue
    events.push({
      minute: b.minute,
      isHome: b.team?.id === match.homeTeam.id,
      icon: b.card === 'RED_CARD' ? '🟥' : b.card === 'YELLOW_RED_CARD' ? '🟨🟥' : '🟨',
      label: <PlayerLink id={b.player?.id} name={b.player?.name} />,
    })
  }

  for (const s of match.substitutions ?? []) {
    if (s.minute === null) continue
    events.push({
      minute: s.minute,
      isHome: s.team?.id === match.homeTeam.id,
      icon: '🔄',
      label: (
        <span>
          <PlayerLink id={s.playerIn?.id} name={s.playerIn?.name} /> on,{' '}
          <PlayerLink id={s.playerOut?.id} name={s.playerOut?.name} /> off
        </span>
      ),
    })
  }

  events.sort((a, b) => a.minute - b.minute)

  if (events.length === 0) {
    return <p className="py-6 text-center text-sm text-muted">No match events recorded yet.</p>
  }

  return (
    <ul className="space-y-2.5">
      {events.map((e, i) => (
        <li key={i} className={`flex items-center gap-2 text-sm ${e.isHome ? '' : 'flex-row-reverse text-right'}`}>
          <span className="w-9 shrink-0 text-xs text-muted">{e.minute}&apos;</span>
          <span>{e.icon}</span>
          <span className="text-ink">{e.label}</span>
        </li>
      ))}
    </ul>
  )
}
