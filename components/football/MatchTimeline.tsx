import Link from 'next/link'
import type { Match } from '@/lib/footballData'
import { SHOW_CARD_EVENTS, SHOW_SUBSTITUTION_EVENTS } from '@/lib/dataCapabilities'

type EventTone = 'goal' | 'yellow' | 'red' | 'sub'

interface EventRow {
  kind: 'event'
  key: string
  minute: number
  isHome: boolean
  tone: EventTone
  ownGoal?: boolean
  secondYellow?: boolean
  node: React.ReactNode
}

interface DividerRow {
  kind: 'divider'
  key: string
  label: string
}

type Row = EventRow | DividerRow

function PlayerLink({ id, name }: { id?: number; name?: string }) {
  if (!id || !name) return <span>Unknown player</span>
  return (
    <Link href={`/compare?ids=${id}`} className="hover:text-accent">
      {name}
    </Link>
  )
}

function BallIcon({ ownGoal }: { ownGoal?: boolean }) {
  return (
    <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/15">
      <svg viewBox="0 0 24 24" className="h-4 w-4 text-accent" fill="currentColor" aria-hidden>
        <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 2.1 3.3 2.4-1.2 3.9H9.9l-1.2-3.9L12 4.1Zm-6.9 4 2.7 2-1 3.2-2.9-.5A7.9 7.9 0 0 1 5.1 8.1Zm1.8 7.6 2.5-1.8 2.7 2-1 3.2a8 8 0 0 1-4.2-3.4ZM12 19.9l-1.3-3 2.6-1.9 2.6 1.9-1.3 3a8.1 8.1 0 0 1-2.6 0Zm6-4.2-2.9.5-1-3.2 2.7-2 2.7 1.9a7.9 7.9 0 0 1-1.5 2.8Zm.9-6.3-2.9-.5-1.2-3.9L18 4.1a7.9 7.9 0 0 1 .9 5.3Z" />
      </svg>
      {ownGoal && (
        <span
          className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-panel bg-critical"
          aria-hidden
        />
      )}
    </span>
  )
}

function CardIcon({ color }: { color: 'yellow' | 'red' }) {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-raised">
      <span className={`h-3.5 w-2.5 rounded-[2px] ${color === 'yellow' ? 'bg-achievement' : 'bg-critical'}`} aria-hidden />
    </span>
  )
}

function SecondYellowIcon() {
  return (
    <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-raised">
      <span className="absolute left-[7px] top-[5px] h-3.5 w-2.5 -rotate-6 rounded-[2px] bg-achievement" aria-hidden />
      <span className="absolute left-[11px] top-[7px] h-3.5 w-2.5 rotate-6 rounded-[2px] bg-critical" aria-hidden />
    </span>
  )
}

function SubIcon() {
  return (
    <span className="flex h-7 w-7 shrink-0 flex-col items-center justify-center gap-px rounded-full bg-raised text-[9px] leading-none">
      <svg viewBox="0 0 12 12" className="h-2.5 w-2.5 text-good" fill="currentColor" aria-hidden>
        <path d="M6 0 11 6H8v6H4V6H1Z" />
      </svg>
      <svg viewBox="0 0 12 12" className="h-2.5 w-2.5 text-critical" fill="currentColor" aria-hidden>
        <path d="M6 12 1 6h3V0h4v6h3Z" />
      </svg>
    </span>
  )
}

function goalLabel(type: string | null): string {
  if (type === 'OWN') return 'Own goal'
  if (type === 'PENALTY') return 'Goal (Penalty)'
  return 'Goal'
}

// Exported so LiveMatchView can diff the previous poll's event keys against
// the newly fetched match and know exactly which rows are new, without
// duplicating the key-building logic in two places.
export function eventKeys(match: Match): Set<string> {
  const keys = new Set<string>()
  ;(match.goals ?? []).forEach((g, i) => {
    keys.add(`goal:${i}:${g.scorer?.id ?? g.scorer?.name ?? 'unknown'}:${g.minute}:${g.type}`)
  })
  if (SHOW_CARD_EVENTS) {
    ;(match.bookings ?? []).forEach((b, i) => {
      keys.add(`card:${i}:${b.player?.id ?? b.player?.name ?? 'unknown'}:${b.minute}:${b.card}`)
    })
  }
  if (SHOW_SUBSTITUTION_EVENTS) {
    ;(match.substitutions ?? []).forEach((s, i) => {
      keys.add(`sub:${i}:${s.playerIn?.id ?? s.playerIn?.name}:${s.playerOut?.id ?? s.playerOut?.name}:${s.minute}`)
    })
  }
  return keys
}

export default function MatchTimeline({ match, highlightedKeys }: { match: Match; highlightedKeys?: Set<string> }) {
  // Goals' running score is derived by replaying every goal with a known
  // minute in chronological order — real data, never fabricated. A goal
  // missing a minute (or an unrecognized team reference) breaks the tally,
  // so once that happens no further score-after values are recorded rather
  // than risk showing a wrong number.
  const scoreAfterByIndex = new Map<number, string>()
  const goalsWithIndex = (match.goals ?? [])
    .map((g, i) => ({ g, i }))
    .filter((x) => x.g.minute !== null)
    .sort((a, b) => a.g.minute! - b.g.minute!)
  let homeTally = 0
  let awayTally = 0
  let tallyBroken = false
  for (const { g, i } of goalsWithIndex) {
    if (g.team?.id === match.homeTeam.id) homeTally++
    else if (g.team?.id === match.awayTeam.id) awayTally++
    else tallyBroken = true
    if (!tallyBroken) scoreAfterByIndex.set(i, `${homeTally}\u2013${awayTally}`)
  }

  const ascending: Row[] = []

  ;(match.goals ?? []).forEach((g, i) => {
    if (g.minute === null) return
    const key = `goal:${i}:${g.scorer?.id ?? g.scorer?.name ?? 'unknown'}:${g.minute}:${g.type}`
    const scoreAfter = scoreAfterByIndex.get(i) ?? null
    ascending.push({
      kind: 'event',
      key,
      minute: g.minute,
      isHome: g.team?.id === match.homeTeam.id,
      tone: 'goal',
      ownGoal: g.type === 'OWN',
      node: (
        <div
          className={`rounded-sm border border-accent/30 bg-accent/10 px-2.5 py-1.5 ${
            highlightedKeys?.has(key) ? 'animate-pulse' : ''
          }`}
        >
          <p className="font-semibold text-ink">
            <PlayerLink id={g.scorer?.id} name={g.scorer?.name} />
          </p>
          <p className="text-[11px] text-muted">
            {goalLabel(g.type)}
            {scoreAfter ? ` \u00b7 ${scoreAfter}` : ''}
          </p>
          {g.assist && (
            <p className="text-[11px] text-muted">
              Assist: <PlayerLink id={g.assist.id} name={g.assist.name} />
            </p>
          )}
        </div>
      ),
    })
  })

  if (SHOW_CARD_EVENTS) {
    ;(match.bookings ?? []).forEach((b, i) => {
      if (b.minute === null) return
      const key = `card:${i}:${b.player?.id ?? b.player?.name ?? 'unknown'}:${b.minute}:${b.card}`
      ascending.push({
        kind: 'event',
        key,
        minute: b.minute,
        isHome: b.team?.id === match.homeTeam.id,
        tone: b.card === 'RED_CARD' || b.card === 'YELLOW_RED_CARD' ? 'red' : 'yellow',
        secondYellow: b.card === 'YELLOW_RED_CARD',
        node: (
          <div className={highlightedKeys?.has(key) ? 'animate-pulse' : ''}>
            <p className="font-medium text-ink">
              <PlayerLink id={b.player?.id} name={b.player?.name} />
            </p>
            <p className="text-[11px] text-muted">
              {b.card === 'YELLOW_RED_CARD' ? 'Second yellow card' : b.card === 'RED_CARD' ? 'Red card' : 'Yellow card'}
            </p>
          </div>
        ),
      })
    })
  }

  if (SHOW_SUBSTITUTION_EVENTS) {
    ;(match.substitutions ?? []).forEach((s, i) => {
      if (s.minute === null) return
      const key = `sub:${i}:${s.playerIn?.id ?? s.playerIn?.name}:${s.playerOut?.id ?? s.playerOut?.name}:${s.minute}`
      ascending.push({
        kind: 'event',
        key,
        minute: s.minute,
        isHome: s.team?.id === match.homeTeam.id,
        tone: 'sub',
        node: (
          <div className={highlightedKeys?.has(key) ? 'animate-pulse' : ''}>
            <p className="leading-snug text-good">
              <PlayerLink id={s.playerIn?.id} name={s.playerIn?.name} /> <span className="text-[11px]">in</span>
            </p>
            <p className="leading-snug text-critical">
              <PlayerLink id={s.playerOut?.id} name={s.playerOut?.name} /> <span className="text-[11px]">off</span>
            </p>
          </div>
        ),
      })
    })
  }

  ascending.sort((a, b) => (a.kind === 'event' && b.kind === 'event' ? a.minute - b.minute : 0))

  // Half-time / full-time dividers are only ever inserted where the real
  // data supports them — a half-time score once second-half events exist,
  // a full-time score once the match is actually FINISHED. No "extra time"
  // divider: football-data.org doesn't expose a period/duration field on
  // this tier, so there's no reliable signal to place one without guessing.
  const firstSecondHalfIdx = ascending.findIndex((r) => r.kind === 'event' && r.minute > 45)
  if (firstSecondHalfIdx > -1) {
    const ht = match.score.halfTime
    ascending.splice(firstSecondHalfIdx, 0, {
      kind: 'divider',
      key: 'divider:halftime',
      label: ht && ht.home !== null && ht.away !== null ? `Half-time \u00b7 ${ht.home}\u2013${ht.away}` : 'Half-time',
    })
  }
  if (match.status === 'FINISHED') {
    const ft = match.score.fullTime
    ascending.push({
      kind: 'divider',
      key: 'divider:fulltime',
      label: ft.home !== null && ft.away !== null ? `Full-time \u00b7 ${ft.home}\u2013${ft.away}` : 'Full-time',
    })
  }

  const rows = ascending.slice().reverse()

  if (rows.length === 0) {
    return <p className="py-6 text-center text-sm text-muted">No match events recorded yet.</p>
  }

  return (
    <ol className="relative">
      {rows.map((r, i) => {
        if (r.kind === 'divider') {
          return (
            <li key={r.key} className="py-2 pl-10 text-[11px] font-semibold uppercase tracking-wide text-muted">
              {r.label}
            </li>
          )
        }
        const isLast = i === rows.length - 1
        return (
          <li key={r.key} className="flex gap-3 pb-4 last:pb-0">
            <div className="flex w-7 shrink-0 flex-col items-center">
              {r.tone === 'goal' && <BallIcon ownGoal={r.ownGoal} />}
              {r.tone === 'yellow' && <CardIcon color="yellow" />}
              {r.tone === 'red' && (r.secondYellow ? <SecondYellowIcon /> : <CardIcon color="red" />)}
              {r.tone === 'sub' && <SubIcon />}
              {!isLast && <span className="mt-1 w-px flex-1 bg-line" aria-hidden />}
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="mb-1 flex items-center gap-2">
                <span className="w-9 shrink-0 rounded-sm bg-raised px-1.5 py-0.5 text-center text-[11px] font-semibold text-muted">
                  {r.minute}&apos;
                </span>
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted">
                  {r.isHome ? match.homeTeam.name : match.awayTeam.name}
                </span>
              </div>
              <div className="text-xs sm:text-sm">{r.node}</div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
