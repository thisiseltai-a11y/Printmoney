// Placeholder sample data for pages whose real backend hasn't been built
// yet (the weekly arena job, results, leaderboards, and teams — Steps 2-4
// of the Lichess-community plan). Centralized here so those steps can
// replace this one file with real Supabase queries instead of hunting
// hardcoded arrays across components.

export interface LeaderboardRow {
  rank: number
  username: string
  points: number
}

export const SAMPLE_LEADERBOARD: LeaderboardRow[] = [
  { rank: 1, username: 'knightrider88', points: 142 },
  { rank: 2, username: 'queensgambit_fl', points: 128 },
  { rank: 3, username: 'rook_and_roll', points: 115 },
  { rank: 4, username: 'bishopbaiter', points: 101 },
  { rank: 5, username: 'pawnstorm305', points: 96 },
]

export const SAMPLE_SEASON_LEADERBOARD: LeaderboardRow[] = [
  { rank: 1, username: 'queensgambit_fl', points: 512 },
  { rank: 2, username: 'knightrider88', points: 487 },
  { rank: 3, username: 'castling_carlos', points: 455 },
  { rank: 4, username: 'rook_and_roll', points: 430 },
  { rank: 5, username: 'pawnstorm305', points: 398 },
]

export interface TeamMember {
  username: string
  points: number
}

export interface TeamRow {
  id: string
  name: string
  points: number
  members: TeamMember[]
}

export const SAMPLE_TEAMS: TeamRow[] = [
  {
    id: 'kava-knights',
    name: 'Kava Knights',
    points: 612,
    members: [
      { username: 'knightrider88', points: 142 },
      { username: 'pawnstorm305', points: 96 },
      { username: 'd4_or_die', points: 88 },
      { username: 'enpassant_ed', points: 81 },
      { username: 'rookie_rachel', points: 77 },
      { username: 'checkmate_chuy', points: 64 },
      { username: 'fianchetto_fran', points: 42 },
      { username: 'stalemate_stan', points: 22 },
    ],
  },
  {
    id: 'ftl-fianchetto',
    name: 'FTL Fianchetto',
    points: 540,
    members: [
      { username: 'queensgambit_fl', points: 128 },
      { username: 'rook_and_roll', points: 115 },
      { username: 'castling_carlos', points: 110 },
      { username: 'bongcloud_betty', points: 98 },
      { username: 'zugzwang_zane', points: 89 },
      { username: 'en_croissant', points: 0 },
    ],
  },
  {
    id: 'boca-bishops',
    name: 'Boca Bishops',
    points: 489,
    members: [
      { username: 'bishopbaiter', points: 101 },
      { username: 'skewer_sam', points: 94 },
      { username: 'forkmaster_fe', points: 90 },
      { username: 'luft_larry', points: 85 },
      { username: 'opposite_colors', points: 79 },
    ],
  },
]

export interface PastArena {
  week: string
  winner: string
  players: number
  prizeStatus: 'pending' | 'confirmed'
}

export const SAMPLE_PAST_ARENAS: PastArena[] = [
  { week: 'Dec 11, 2026', winner: 'rook_and_roll', players: 44, prizeStatus: 'pending' },
  { week: 'Dec 4, 2026', winner: 'queensgambit_fl', players: 38, prizeStatus: 'confirmed' },
  { week: 'Nov 27, 2026', winner: 'knightrider88', players: 41, prizeStatus: 'confirmed' },
]

// Next Thursday 8pm, approximated as ET (UTC-5, DST not accounted for) —
// this whole value is a placeholder stand-in for Step 2's real tournament
// config (day/time/time-control), which will replace it with a scheduled,
// configurable arena time.
function nextThursday8pmEt(): Date {
  const now = Date.now()
  for (let addDays = 0; addDays < 8; addDays++) {
    const d = new Date()
    const candidate = new Date(
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + addDays, 20 + 5, 0, 0)
    )
    if (candidate.getUTCDay() === 4 && candidate.getTime() > now) return candidate
  }
  return new Date(now + 7 * 24 * 60 * 60 * 1000)
}

export const SAMPLE_NEXT_ARENA = {
  startsAt: nextThursday8pmEt(),
  playersJoined: 42,
  // Placeholder destination until Step 2 creates real arenas with real ids.
  joinUrl: 'https://lichess.org/tournament',
}
