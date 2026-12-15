import { getSupabase, dbConfigured } from './supabase'
import {
  ARENA_DAY_OF_WEEK,
  ARENA_HOUR_UTC,
  ARENA_MINUTE_UTC,
  ARENA_NAME,
  ARENA_CLOCK_TIME_MINUTES,
  ARENA_CLOCK_INCREMENT_SECONDS,
  ARENA_DURATION_MINUTES,
  ARENA_RATED,
} from '@/config/site'

export interface Arena {
  lichessId: string
  name: string
  startsAt: Date
  durationMinutes: number
}

// The next configured weekly slot strictly after `after` (UTC day/hour/minute
// from config/site.ts).
export function nextArenaSlot(after: Date): Date {
  for (let addDays = 0; addDays < 8; addDays++) {
    const candidate = new Date(
      Date.UTC(after.getUTCFullYear(), after.getUTCMonth(), after.getUTCDate() + addDays, ARENA_HOUR_UTC, ARENA_MINUTE_UTC, 0)
    )
    if (candidate.getUTCDay() === ARENA_DAY_OF_WEEK && candidate.getTime() > after.getTime()) return candidate
  }
  // Unreachable in practice (a matching weekday always falls within 7 days),
  // but keeps the return type non-nullable.
  return new Date(after.getTime() + 7 * 24 * 60 * 60 * 1000)
}

function rowToArena(row: { lichess_id: string; name: string; starts_at: string; duration_minutes: number }): Arena {
  return {
    lichessId: row.lichess_id,
    name: row.name,
    startsAt: new Date(row.starts_at),
    durationMinutes: row.duration_minutes,
  }
}

// The arena that's either currently running or, if none is, the soonest
// upcoming one. Null if nothing's been scheduled yet (cron hasn't run, or
// LICHESS_API_TOKEN isn't configured).
export async function getCurrentOrNextArena(): Promise<Arena | null> {
  if (!dbConfigured()) return null
  const supabase = getSupabase()
  const { data } = await supabase.from('arenas').select('*').order('starts_at', { ascending: false }).limit(5)
  if (!data || data.length === 0) return null

  const now = Date.now()
  const arenas = data.map(rowToArena)
  const live = arenas.find((a) => a.startsAt.getTime() <= now && now < a.startsAt.getTime() + a.durationMinutes * 60_000)
  if (live) return live

  const upcoming = arenas
    .filter((a) => a.startsAt.getTime() > now)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())[0]
  return upcoming ?? null
}

export interface LichessTournamentInfo {
  nbPlayers: number
  isFinished: boolean
  isStarted: boolean
  standing: { rank: number; name: string; score: number; rating: number; provisional: boolean }[]
}

// Public, unauthenticated endpoint — live player count / standings for a
// tournament, whether it's upcoming, running, or just finished. `standing`
// is populated even before the arena starts (joined players, all at score
// 0), which is what powers the "who's joined" roster on the Arena page.
export async function fetchLichessTournamentInfo(lichessId: string): Promise<LichessTournamentInfo | null> {
  try {
    const res = await fetch(`https://lichess.org/api/tournament/${encodeURIComponent(lichessId)}`, {
      headers: { 'User-Agent': 'Rokade (rokadechess.com)' },
      next: { revalidate: 30 },
    })
    if (!res.ok) return null
    const data = await res.json()
    return {
      nbPlayers: data?.nbPlayers ?? 0,
      isFinished: !!data?.isFinished,
      isStarted: typeof data?.secondsToStart !== 'number',
      standing: (data?.standing?.players ?? []).map(
        (p: { rank: number; name: string; score: number; rating: number; provisional?: boolean }) => ({
          rank: p.rank,
          name: p.name,
          score: p.score,
          rating: p.rating,
          provisional: !!p.provisional,
        })
      ),
    }
  } catch {
    return null
  }
}

export interface ArenaCardData {
  arena: { lichessId: string; name: string; startsAt: string } | null
  nbPlayers: number
  isLive: boolean
  // The next occurrence of the recurring weekly slot (config/site.ts),
  // computed independent of the DB. Used by <NextArenaCard> as the countdown
  // target whenever `arena` is null, so the card shows a real date instead
  // of a dead-end "check back soon" — e.g. in the gap between a finished
  // arena and the next day's cron tick creating the next DB row.
  nextScheduledAt: string
}

// Ready-to-render props for <NextArenaCard>, used by both the homepage and
// the Arena page so they stay in sync.
export async function getArenaCardData(): Promise<ArenaCardData> {
  const arena = await getCurrentOrNextArena()
  const nextScheduledAt = nextArenaSlot(new Date()).toISOString()
  if (!arena) return { arena: null, nbPlayers: 0, isLive: false, nextScheduledAt }

  const now = Date.now()
  const isLive = arena.startsAt.getTime() <= now && now < arena.startsAt.getTime() + arena.durationMinutes * 60_000
  const info = await fetchLichessTournamentInfo(arena.lichessId)

  return {
    arena: { lichessId: arena.lichessId, name: arena.name, startsAt: arena.startsAt.toISOString() },
    nbPlayers: info?.nbPlayers ?? 0,
    isLive,
    nextScheduledAt,
  }
}

interface CreateResult {
  created: boolean
  reason?: string
  arena?: Arena
}

// Idempotent: only creates a new arena if there isn't already one scheduled
// in the future. Safe to call from a cron job on any schedule (daily is
// plenty) — it no-ops on every run except the one where the previous arena
// has passed and no next one exists yet.
export async function createArenaIfNeeded(): Promise<CreateResult> {
  if (!dbConfigured()) return { created: false, reason: 'Supabase not configured' }
  const token = process.env.LICHESS_API_TOKEN
  if (!token) return { created: false, reason: 'LICHESS_API_TOKEN not configured' }

  const supabase = getSupabase()
  const { data: existing } = await supabase
    .from('arenas')
    .select('starts_at')
    .gt('starts_at', new Date().toISOString())
    .limit(1)
    .maybeSingle()
  if (existing) return { created: false, reason: 'An upcoming arena already exists' }

  const startsAt = nextArenaSlot(new Date())
  const body = new URLSearchParams({
    name: ARENA_NAME,
    clockTime: String(ARENA_CLOCK_TIME_MINUTES),
    clockIncrement: String(ARENA_CLOCK_INCREMENT_SECONDS),
    minutes: String(ARENA_DURATION_MINUTES),
    startDate: String(startsAt.getTime()),
    rated: String(ARENA_RATED),
  })

  const res = await fetch('https://lichess.org/api/tournament', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'Rokade (rokadechess.com)',
    },
    body,
  })
  if (!res.ok) {
    return { created: false, reason: `Lichess tournament creation failed: ${res.status} ${await res.text()}` }
  }
  const data = await res.json()

  const { error } = await supabase.from('arenas').insert({
    lichess_id: data.id,
    name: data.fullName ?? ARENA_NAME,
    starts_at: startsAt.toISOString(),
    duration_minutes: ARENA_DURATION_MINUTES,
  })
  if (error) return { created: false, reason: `Created on Lichess but failed to save: ${error.message}` }

  return { created: true, arena: { lichessId: data.id, name: data.fullName ?? ARENA_NAME, startsAt, durationMinutes: ARENA_DURATION_MINUTES } }
}
