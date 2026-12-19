import Link from 'next/link'
import type { ReactNode } from 'react'
import type { Match } from '@/lib/footballData'

type EventTone = 'goal' | 'yellow' | 'red' | 'sub'

interface TimelineRow {
  minute: number
  isHome: boolean
  icon: string
  tone: EventTone
  label: ReactNode
}

const TONE_CHIP_CLASSES: Record<EventTone, string> = {
  goal: 'bg-accent/15',
  yellow: 'bg-achievement/20',
  red: 'bg-critical/15',
  sub: 'bg-raised',
}

function PlayerLink({ id, name }: { id?: number; name?: string }) {
  if (!id || !name) return <span>Unknown player</span>
  return (
    <Link href={`/compare?ids=${id}`} className="hover:text-accent">
      {name}
    </Link>
  )
}

function goalSuffix(type: string | null): string {
  if (type === 'OWN') return ' OG'
  if (type === 'PENALTY') return ' pen'
  return ''
}

export default function MatchTimeline({ match }: { match: Match }) {
  // Goals are grouped by scorer — a player who's scored more than once shows
  // on a single row with every minute listed (e.g. "Barnes 34', 51'"),
  // sorted at their earliest goal's minute, instead of one row per goal.
  const goalsByScorer = new Map<
    string,
    { isHome: boolean; scorerId?: number; name: string; minutes: { minute: number; type: string | null }[] }
  >()
  for (const g of match.goals ?? []) {
    if (g.minute === null || !g.scorer) continue
    const key = g.scorer.id ? `id:${g.scorer.id}` : `name:${g.scorer.name}`
    const existing = goalsByScorer.get(key)
    if (existing) {
      existing.minutes.push({ minute: g.minute, type: g.type })
    } else {
      goalsByScorer.set(key, {
        isHome: g.team?.id === match.homeTeam.id,
        scorerId: g.scorer.id,
        name: g.scorer.name,
        minutes: [{ minute: g.minute, type: g.type }],
      })
    }
  }

  const rows: TimelineRow[] = []
  for (const scorer of Array.from(goalsByScorer.values())) {
    const sortedMinutes = scorer.minutes.slice().sort((a, b) => a.minute - b.minute)
    rows.push({
      minute: sortedMinutes[0].minute,
      isHome: scorer.isHome,
      icon: '⚽',
      tone: 'goal',
      label: (
        <span>
          <PlayerLink id={scorer.scorerId} name={scorer.name} />{' '}
          {sortedMinutes.map((m) => `${m.minute}'${goalSuffix(m.type)}`).join(', ')}
        </span>
      ),
    })
  }

  for (const b of match.bookings ?? []) {
    if (b.minute === null) continue
    rows.push({
      minute: b.minute,
      isHome: b.team?.id === match.homeTeam.id,
      icon: b.card === 'RED_CARD' ? '🟥' : b.card === 'YELLOW_RED_CARD' ? '🟨🟥' : '🟨',
      tone: b.card === 'RED_CARD' || b.card === 'YELLOW_RED_CARD' ? 'red' : 'yellow',
      label: (
        <span>
          <PlayerLink id={b.player?.id} name={b.player?.name} /> {b.minute}&apos;
        </span>
      ),
    })
  }

  for (const s of match.substitutions ?? []) {
    if (s.minute === null) continue
    rows.push({
      minute: s.minute,
      isHome: s.team?.id === match.homeTeam.id,
      icon: '🔄',
      tone: 'sub',
      label: (
        <span>
          <PlayerLink id={s.playerIn?.id} name={s.playerIn?.name} /> on,{' '}
          <PlayerLink id={s.playerOut?.id} name={s.playerOut?.name} /> off {s.minute}&apos;
        </span>
      ),
    })
  }

  rows.sort((a, b) => a.minute - b.minute)

  if (rows.length === 0) {
    return <p className="py-6 text-center text-sm text-muted">No match events recorded yet.</p>
  }

  return (
    <ul className="divide-y divide-line/60">
      {rows.map((r, i) => (
        <li key={i} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-2.5 text-xs sm:text-sm">
          <span className="min-w-0 text-left leading-snug text-ink">{r.isHome ? r.label : null}</span>
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${TONE_CHIP_CLASSES[r.tone]}`}
            aria-hidden
          >
            {r.icon}
          </span>
          <span className="min-w-0 text-left leading-snug text-ink">{!r.isHome ? r.label : null}</span>
        </li>
      ))}
    </ul>
  )
}
