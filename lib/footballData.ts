// Server-only client for football-data.org's v4 REST API — the free-tier
// data source backing this dashboard (see the plan's "Data depth" decision:
// no xG, no transfer value, just scores/standings/fixtures/squads).
//
// Every function here degrades to an empty/null result instead of throwing
// when FOOTBALL_DATA_API_KEY isn't set or a request fails — same spirit as
// lib/supabase.ts's dbConfigured() guard, so pages can render a friendly
// "not connected yet" state rather than crashing.

const BASE_URL = 'https://api.football-data.org/v4'

export function footballDataConfigured(): boolean {
  return !!process.env.FOOTBALL_DATA_API_KEY
}

async function fdFetch<T>(path: string, revalidateSeconds: number): Promise<T | null> {
  if (!footballDataConfigured()) return null
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      headers: { 'X-Auth-Token': process.env.FOOTBALL_DATA_API_KEY as string },
      next: { revalidate: revalidateSeconds },
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

export interface Competition {
  id: number
  code: string
  name: string
  emblem: string | null
}

export interface StandingTeam {
  id: number
  name: string
  crest: string | null
}

export interface StandingRow {
  position: number
  team: StandingTeam
  playedGames: number
  won: number
  draw: number
  lost: number
  points: number
  goalDifference: number
  form: string | null
}

export interface MatchTeam {
  id: number
  name: string
  crest: string | null
}

export interface Match {
  id: number
  utcDate: string
  status: string // SCHEDULED | TIMED | IN_PLAY | PAUSED | FINISHED | POSTPONED | CANCELLED
  matchday: number | null
  homeTeam: MatchTeam
  awayTeam: MatchTeam
  score: {
    winner: string | null
    fullTime: { home: number | null; away: number | null }
  }
  competition?: { id: number; name: string; emblem: string | null }
}

export interface TeamSquadMember {
  id: number
  name: string
  position: string | null
  nationality: string | null
}

export interface TeamDetail {
  id: number
  name: string
  crest: string | null
  venue: string | null
  founded: number | null
  squad: TeamSquadMember[]
}

export async function getCompetitions(): Promise<Competition[]> {
  const data = await fdFetch<{ competitions: Competition[] }>('/competitions', 60 * 60)
  return data?.competitions ?? []
}

export async function getStandings(code: string): Promise<StandingRow[]> {
  const data = await fdFetch<{ standings: { type: string; table: StandingRow[] }[] }>(
    `/competitions/${code}/standings`,
    10 * 60
  )
  const total = data?.standings.find((s) => s.type === 'TOTAL')
  return total?.table ?? []
}

export async function getMatches(
  code: string,
  status?: 'SCHEDULED' | 'LIVE' | 'FINISHED'
): Promise<Match[]> {
  const qs = status ? `?status=${status}` : ''
  const revalidate = status === 'LIVE' ? 60 : 5 * 60
  const data = await fdFetch<{ matches: Match[] }>(`/competitions/${code}/matches${qs}`, revalidate)
  return data?.matches ?? []
}

export async function getTeam(id: number | string): Promise<TeamDetail | null> {
  return fdFetch<TeamDetail>(`/teams/${id}`, 10 * 60)
}

export async function getTeamMatches(id: number | string): Promise<Match[]> {
  const data = await fdFetch<{ matches: Match[] }>(`/teams/${id}/matches`, 5 * 60)
  return (data?.matches ?? []).slice(0, 10)
}

export async function getMatch(id: number | string): Promise<Match | null> {
  return fdFetch<Match>(`/matches/${id}`, 60)
}
