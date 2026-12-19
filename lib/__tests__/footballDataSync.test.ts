// Unit tests for the idempotent sync pipeline (Phase 1 of the sync
// throughput/integrity work). What these can and can't cover, honestly:
//
// - computeMatchStatEvents is pure and DB-free, so it's tested directly
//   against the real implementation in lib/footballDataSync.ts.
// - The actual atomicity/idempotency guarantee for persisted data lives in
//   supabase/schema.sql's apply_match_stats() Postgres function (its body
//   is one implicit transaction) and claim_sync_queue_batch()'s `for
//   update skip locked`. This sandbox has no live Postgres to run those
//   against, so the tests below use a small in-memory mirror of each
//   function's algorithm to verify the *design* is idempotent/concurrency-
//   safe/interruption-safe — they do not execute the real SQL. Treat a
//   pass here as confidence in the algorithm, not a substitute for the
//   manual Supabase smoke test described in the handoff notes.
import { describe, expect, it } from 'vitest'
import { computeMatchStatEvents, type MatchDetail } from '../footballDataSync'

describe('computeMatchStatEvents', () => {
  it('counts lineup appearances, goals (excluding own goals), and cards once per player', () => {
    const match: MatchDetail = {
      homeTeam: { lineup: [{ id: 1, name: 'Striker' }, { id: 2, name: 'Defender' }] },
      awayTeam: { lineup: [{ id: 3, name: 'Keeper' }] },
      substitutions: [{ playerIn: { id: 4, name: 'Sub' } }],
      goals: [
        { type: 'REGULAR', scorer: { id: 1, name: 'Striker' } },
        { type: 'REGULAR', scorer: { id: 1, name: 'Striker' } },
        { type: 'OWN', scorer: { id: 3, name: 'Keeper' } },
      ],
      bookings: [
        { card: 'YELLOW_CARD', player: { id: 2, name: 'Defender' } },
        { card: 'RED_CARD', player: { id: 2, name: 'Defender' } },
      ],
    }

    const events = computeMatchStatEvents(match)
    const find = (playerId: number, statType: string) => events.find((e) => e.playerId === playerId && e.statType === statType)

    expect(find(1, 'appearance')?.amount).toBe(1)
    expect(find(1, 'goal')?.amount).toBe(2) // a brace is one event with amount 2, not two rows
    expect(find(3, 'goal')).toBeUndefined() // own goals never credit the scorer
    expect(find(4, 'appearance')?.amount).toBe(1) // substitute-in counts as an appearance
    expect(find(2, 'yellow_card')?.amount).toBe(1)
    expect(find(2, 'red_card')?.amount).toBe(1)
  })

  it('ignores events with no player id or name rather than crediting a malformed ref', () => {
    const match: MatchDetail = {
      goals: [{ type: 'REGULAR', scorer: { name: 'No Id' } }, { type: 'REGULAR', scorer: { id: 9 } }],
    }
    expect(computeMatchStatEvents(match)).toEqual([])
  })

  it('is deterministic — the same payload always produces the same events', () => {
    const match: MatchDetail = {
      homeTeam: { lineup: [{ id: 1, name: 'A' }] },
      goals: [{ type: 'REGULAR', scorer: { id: 1, name: 'A' } }],
    }
    expect(computeMatchStatEvents(match)).toEqual(computeMatchStatEvents(match))
  })
})

// ---------------------------------------------------------------------
// In-memory mirror of apply_match_stats()'s delta algorithm (ledger +
// signed-delta application), used only to verify the algorithm's
// idempotency and correction properties. Keep this in lockstep with the
// real SQL function in supabase/schema.sql if that function's logic ever
// changes — this is a model of it, not a wrapper around it.
// ---------------------------------------------------------------------
interface LedgerEvent {
  playerId: number
  statType: string
  amount: number
}

function applyMatchStatsMirror(
  ledger: Map<string, number>, // key: `${matchId}:${playerId}:${statType}` -> amount
  playerStats: Map<string, Record<string, number>>, // key: playerId -> { appearance, goal, yellow_card, red_card }
  matchId: number,
  events: LedgerEvent[]
) {
  const seenKeys = new Set<string>()
  for (const ev of events) {
    const ledgerKey = `${matchId}:${ev.playerId}:${ev.statType}`
    seenKeys.add(ledgerKey)
    const oldAmount = ledger.get(ledgerKey) ?? 0
    const delta = ev.amount - oldAmount
    ledger.set(ledgerKey, ev.amount)
    if (delta !== 0) {
      const row = playerStats.get(String(ev.playerId)) ?? { appearance: 0, goal: 0, yellow_card: 0, red_card: 0 }
      row[ev.statType] = Math.max((row[ev.statType] ?? 0) + delta, 0)
      playerStats.set(String(ev.playerId), row)
    }
  }
  // Correction path: anything this match's ledger still credits that the
  // fresh event list no longer includes gets zeroed out.
  Array.from(ledger.entries()).forEach(([key, amount]) => {
    if (!key.startsWith(`${matchId}:`) || amount === 0 || seenKeys.has(key)) return
    const [, playerId, statType] = key.split(':')
    ledger.set(key, 0)
    const row = playerStats.get(playerId) ?? { appearance: 0, goal: 0, yellow_card: 0, red_card: 0 }
    row[statType] = Math.max((row[statType] ?? 0) - amount, 0)
    playerStats.set(playerId, row)
  })
}

describe('apply_match_stats algorithm mirror — duplicate processing', () => {
  it('reprocessing the identical match twice is a true no-op the second time', () => {
    const ledger = new Map<string, number>()
    const stats = new Map<string, Record<string, number>>()
    const events: LedgerEvent[] = [{ playerId: 1, statType: 'goal', amount: 2 }]

    applyMatchStatsMirror(ledger, stats, 100, events)
    const afterFirst = JSON.stringify(stats.get('1'))

    applyMatchStatsMirror(ledger, stats, 100, events) // same match, same events again
    expect(stats.get('1')?.goal).toBe(2) // not 4 — duplicate processing never double-counts
    expect(JSON.stringify(stats.get('1'))).toBe(afterFirst)
  })

  it('processing two different matches for the same player accumulates correctly', () => {
    const ledger = new Map<string, number>()
    const stats = new Map<string, Record<string, number>>()
    applyMatchStatsMirror(ledger, stats, 100, [{ playerId: 1, statType: 'goal', amount: 1 }])
    applyMatchStatsMirror(ledger, stats, 101, [{ playerId: 1, statType: 'goal', amount: 2 }])
    expect(stats.get('1')?.goal).toBe(3)
  })
})

describe('apply_match_stats algorithm mirror — corrections', () => {
  it('a correction that increases a stat applies only the positive difference', () => {
    const ledger = new Map<string, number>()
    const stats = new Map<string, Record<string, number>>()
    applyMatchStatsMirror(ledger, stats, 100, [{ playerId: 1, statType: 'goal', amount: 1 }])
    applyMatchStatsMirror(ledger, stats, 100, [{ playerId: 1, statType: 'goal', amount: 2 }]) // VAR adds a second goal
    expect(stats.get('1')?.goal).toBe(2)
  })

  it('a correction that removes a previously-credited event nets the stat back down, never below zero', () => {
    const ledger = new Map<string, number>()
    const stats = new Map<string, Record<string, number>>()
    applyMatchStatsMirror(ledger, stats, 100, [{ playerId: 1, statType: 'red_card', amount: 1 }])
    applyMatchStatsMirror(ledger, stats, 100, []) // card overturned on appeal
    expect(stats.get('1')?.red_card).toBe(0)
  })
})

describe('apply_match_stats algorithm mirror — interrupted processing', () => {
  it('a half-applied match (process died after event 1 of 2) converges to the correct total once reprocessed cleanly', () => {
    const ledger = new Map<string, number>()
    const stats = new Map<string, Record<string, number>>()
    const fullEvents: LedgerEvent[] = [
      { playerId: 1, statType: 'goal', amount: 1 },
      { playerId: 2, statType: 'yellow_card', amount: 1 },
    ]

    // Simulate "the process was killed after writing event 1 but never
    // got to event 2" by only applying a prefix of the event list.
    applyMatchStatsMirror(ledger, stats, 100, [fullEvents[0]])
    expect(stats.get('2')).toBeUndefined() // event 2 never landed — this is the interrupted state

    // The retry sends the whole event list again, exactly like a real
    // retry would (apply_match_stats recomputes from the fetched match
    // payload every time, it never resumes a previous partial attempt).
    applyMatchStatsMirror(ledger, stats, 100, fullEvents)
    expect(stats.get('1')?.goal).toBe(1) // not 2 — the first (complete) application wasn't double-counted
    expect(stats.get('2')?.yellow_card).toBe(1)
  })
})

// ---------------------------------------------------------------------
// In-memory mirror of claim_sync_queue_batch()'s SKIP LOCKED semantics —
// verifies the claim algorithm can't hand the same row to two concurrent
// callers, and that a stale claim becomes reclaimable.
// ---------------------------------------------------------------------
interface FakeQueueRow {
  id: number
  processed: boolean
  claimedAt: number | null
}

function claimBatch(rows: FakeQueueRow[], limit: number, now: number, staleMs: number): FakeQueueRow[] {
  const claimable = rows.filter((r) => !r.processed && (r.claimedAt === null || now - r.claimedAt > staleMs))
  const claimed = claimable.slice(0, limit)
  for (const row of claimed) row.claimedAt = now
  return claimed
}

describe('claim_sync_queue_batch algorithm mirror — concurrent execution', () => {
  it('two concurrent callers claiming from the same queue never receive the same row', () => {
    const rows: FakeQueueRow[] = [1, 2, 3].map((id) => ({ id, processed: false, claimedAt: null }))
    const now = Date.now()

    const callerA = claimBatch(rows, 2, now, 5 * 60_000)
    const callerB = claimBatch(rows, 2, now, 5 * 60_000) // runs "at the same time", sees A's claims already applied

    const overlap = callerA.filter((a) => callerB.some((b) => b.id === a.id))
    expect(overlap).toEqual([])
    expect(callerA.map((r) => r.id)).toEqual([1, 2])
    expect(callerB.map((r) => r.id)).toEqual([3])
  })

  it('an abandoned claim (older than the stale threshold) becomes reclaimable', () => {
    const staleMs = 5 * 60_000
    const rows: FakeQueueRow[] = [{ id: 1, processed: false, claimedAt: Date.now() - staleMs - 1000 }]
    const reclaimed = claimBatch(rows, 1, Date.now(), staleMs)
    expect(reclaimed.map((r) => r.id)).toEqual([1])
  })

  it('a fresh (non-stale) claim held by another invocation is not reclaimed', () => {
    const staleMs = 5 * 60_000
    const rows: FakeQueueRow[] = [{ id: 1, processed: false, claimedAt: Date.now() - 1000 }]
    const reclaimed = claimBatch(rows, 1, Date.now(), staleMs)
    expect(reclaimed).toEqual([])
  })
})

// ---------------------------------------------------------------------
// In-memory mirror of sync_runs' partial-unique-index mutual exclusion —
// verifies the run-level lock rejects an overlapping second run, and
// recovers once a stale 'running' row is reaped.
// ---------------------------------------------------------------------
type RunStatus = 'running' | 'completed' | 'failed'
interface FakeRun {
  id: number
  status: RunStatus
  startedAt: number
}

function acquireRunLockMirror(runs: FakeRun[], now: number, staleMs: number): FakeRun | null {
  for (const run of runs) {
    if (run.status === 'running' && now - run.startedAt > staleMs) run.status = 'failed' // reap
  }
  if (runs.some((r) => r.status === 'running')) return null // unique-violation equivalent
  const run: FakeRun = { id: runs.length + 1, status: 'running', startedAt: now }
  runs.push(run)
  return run
}

describe('sync run lock algorithm mirror — overlapping cron and manual runs', () => {
  it('a second acquire attempt fails while the first run is still live', () => {
    const runs: FakeRun[] = []
    const first = acquireRunLockMirror(runs, Date.now(), 10 * 60_000)
    const second = acquireRunLockMirror(runs, Date.now(), 10 * 60_000)
    expect(first).not.toBeNull()
    expect(second).toBeNull()
  })

  it('a new acquire succeeds once the live run finishes normally', () => {
    const runs: FakeRun[] = []
    const first = acquireRunLockMirror(runs, Date.now(), 10 * 60_000)!
    first.status = 'completed'
    const second = acquireRunLockMirror(runs, Date.now(), 10 * 60_000)
    expect(second).not.toBeNull()
  })

  it('a crashed run (stuck in running past the stale window) is reaped and a new acquire succeeds — interrupted-run recovery', () => {
    const staleMs = 10 * 60_000
    const runs: FakeRun[] = [{ id: 1, status: 'running', startedAt: Date.now() - staleMs - 1000 }]
    const second = acquireRunLockMirror(runs, Date.now(), staleMs)
    expect(second).not.toBeNull()
    expect(runs[0].status).toBe('failed')
  })
})
