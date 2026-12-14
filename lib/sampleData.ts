// Placeholder sample data for pages whose real backend hasn't been built
// yet (teams — Step 4 of the Lichess-community plan). Centralized here so
// that step can replace this file with real Supabase queries instead of
// hunting hardcoded arrays across components. Solo leaderboard, weekly/
// season points, and past-arena results are real now (lib/results.ts).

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

