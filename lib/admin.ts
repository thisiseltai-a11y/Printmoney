import { getSupabase, dbConfigured } from './supabase'
import { findEligiblePrizeWinner } from './eligibility'
import { getPrizeStatus, type PrizeStatus } from './results'
import { PRIZE_AMOUNT_USD } from '@/config/site'

// Admins are just specific Lichess accounts (there's no separate roles
// table) — set ADMIN_LICHESS_USERNAMES to a comma-separated list in env.
export function isAdmin(username: string): boolean {
  const list = (process.env.ADMIN_LICHESS_USERNAMES || '')
    .split(',')
    .map((u) => u.trim().toLowerCase())
    .filter(Boolean)
  return list.includes(username.toLowerCase())
}

export interface AdminArena {
  id: number
  lichessId: string
  week: string
  winner: string | null
  prizeWinner: string | null
  prizeAmount: number | null
  prizeStatus: PrizeStatus
  disqualified: string[]
}

export async function getAdminArenas(limit = 20): Promise<AdminArena[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()

  const { data } = await supabase
    .from('arenas')
    .select(
      'id, lichess_id, starts_at, finished_at, winner_username, prize_winner_username, prize_amount_usd, prize_paid_at, prize_disqualified_usernames'
    )
    .not('finished_at', 'is', null)
    .order('starts_at', { ascending: false })
    .limit(limit)

  return (data ?? []).map((a) => ({
    id: a.id,
    lichessId: a.lichess_id,
    week: new Date(a.starts_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
    winner: a.winner_username,
    prizeWinner: a.prize_winner_username,
    prizeAmount: a.prize_amount_usd,
    prizeStatus: getPrizeStatus(a.finished_at, a.prize_winner_username, a.prize_paid_at),
    disqualified: a.prize_disqualified_usernames ?? [],
  }))
}

export interface PlayerStats {
  total: number
  recent: { username: string; joinedAt: string }[]
}

// `created_at` is set once, on a player's first-ever login — there's no
// last-login tracking, so this answers "how many people have signed up"
// and "who's recently new," not "who's active right now."
export async function getPlayerStats(limit = 10): Promise<PlayerStats> {
  if (!dbConfigured()) return { total: 0, recent: [] }
  const supabase = getSupabase()

  const [{ count }, { data }] = await Promise.all([
    supabase.from('players').select('*', { count: 'exact', head: true }),
    supabase.from('players').select('lichess_username, created_at').order('created_at', { ascending: false }).limit(limit),
  ])

  return {
    total: count ?? 0,
    recent: (data ?? []).map((p) => ({ username: p.lichess_username, joinedAt: p.created_at })),
  }
}

interface ActionResult {
  ok: boolean
  error?: string
}

export async function markPrizePaid(arenaId: number): Promise<ActionResult> {
  if (!dbConfigured()) return { ok: false, error: 'Not configured' }
  const supabase = getSupabase()

  const { data: arena } = await supabase.from('arenas').select('prize_winner_username').eq('id', arenaId).maybeSingle()
  if (!arena?.prize_winner_username) return { ok: false, error: 'No prize winner to pay' }

  const { error } = await supabase.from('arenas').update({ prize_paid_at: new Date().toISOString() }).eq('id', arenaId)
  if (error) return { ok: false, error: 'Could not update' }
  return { ok: true }
}

// Disqualifies the arena's current prize winner (e.g. after a cheating
// report) and recomputes the next eligible finisher from that arena's full
// results, skipping everyone already disqualified. A winner that was
// already marked paid can't be disqualified — reverse that payment outside
// the app first if it genuinely needs to change.
export async function disqualifyAndRecompute(arenaId: number): Promise<ActionResult> {
  if (!dbConfigured()) return { ok: false, error: 'Not configured' }
  const supabase = getSupabase()

  const { data: arena } = await supabase
    .from('arenas')
    .select('prize_winner_username, prize_disqualified_usernames, prize_paid_at')
    .eq('id', arenaId)
    .maybeSingle()
  if (!arena?.prize_winner_username) return { ok: false, error: 'No prize winner to disqualify' }
  if (arena.prize_paid_at) return { ok: false, error: 'Prize was already marked paid' }

  const disqualified = [...(arena.prize_disqualified_usernames ?? []), arena.prize_winner_username]

  const { data: results } = await supabase
    .from('arena_results')
    .select('lichess_username')
    .eq('arena_id', arenaId)
    .order('rank', { ascending: true })

  const candidates = (results ?? [])
    .map((r) => r.lichess_username)
    .filter((u) => !disqualified.includes(u))
  const newWinner = await findEligiblePrizeWinner(candidates)

  const { error } = await supabase
    .from('arenas')
    .update({
      prize_disqualified_usernames: disqualified,
      prize_winner_username: newWinner,
      prize_amount_usd: newWinner ? PRIZE_AMOUNT_USD : null,
    })
    .eq('id', arenaId)
  if (error) return { ok: false, error: 'Could not update' }
  return { ok: true }
}
