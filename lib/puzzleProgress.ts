import { getSupabase, dbConfigured } from './supabase'

// Same UTC-calendar-date key used for the puzzle's own 24h cache window —
// see components/home/DailyPuzzle.tsx.
function todayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10)
}

function dateMinusOneDay(key: string): string {
  const d = new Date(`${key}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return todayKey(d)
}

function computeStreak(solvedDatesDesc: string[]): number {
  if (solvedDatesDesc.length === 0) return 0
  const today = todayKey()
  const yesterday = dateMinusOneDay(today)
  let expected = solvedDatesDesc[0]
  if (expected !== today && expected !== yesterday) return 0

  let streak = 0
  for (const date of solvedDatesDesc) {
    if (date !== expected) break
    streak += 1
    expected = dateMinusOneDay(expected)
  }
  return streak
}

async function recentSolvedDates(playerId: number): Promise<string[]> {
  const supabase = getSupabase()
  const { data } = await supabase
    .from('puzzle_solves')
    .select('solved_date')
    .eq('player_id', playerId)
    .order('solved_date', { ascending: false })
    .limit(400)
  return (data ?? []).map((row) => row.solved_date as string)
}

export async function hasSolvedToday(playerId: number): Promise<boolean> {
  if (!dbConfigured()) return false
  const supabase = getSupabase()
  const { data } = await supabase
    .from('puzzle_solves')
    .select('id')
    .eq('player_id', playerId)
    .eq('solved_date', todayKey())
    .maybeSingle()
  return !!data
}

export async function getPuzzleStreak(playerId: number): Promise<number> {
  if (!dbConfigured()) return 0
  return computeStreak(await recentSolvedDates(playerId))
}

// Idempotent — a page refresh after solving can't double-count, thanks to
// the (player_id, solved_date) unique constraint.
export async function recordPuzzleSolve(playerId: number, puzzleId: string): Promise<{ streak: number }> {
  const supabase = getSupabase()
  await supabase
    .from('puzzle_solves')
    .upsert({ player_id: playerId, puzzle_id: puzzleId, solved_date: todayKey() }, { onConflict: 'player_id,solved_date', ignoreDuplicates: true })
  const streak = computeStreak(await recentSolvedDates(playerId))
  return { streak }
}
