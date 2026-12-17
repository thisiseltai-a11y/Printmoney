// Server-only client for football-data.org's v4 REST API — the free-tier
// data source backing this dashboard (see the plan's "Data depth" decision:
// no xG, no transfer value, and squads give name/position/nationality only
// — no per-player stats).
//
// Every function here degrades to an empty result instead of throwing when
// FOOTBALL_DATA_API_KEY isn't set or a request fails, but — unlike the
// first cut of this file — it also reports *why*, so a page can tell "not
// configured" apart from "configured but this call failed" (rate limit,
// bad competition code, etc.) instead of just rendering a silent blank.

const BASE_URL = 'https://api.football-data.org/v4'

export function footballDataConfigured(): boolean {
  return !!process.env.FOOTBALL_DATA_API_KEY
}

interface FdOutcome<T> {
  data: T | null
  error: string | null
}

async function fdFetch<T>(path: string, revalidateSeconds: number): Promise<FdOutcome<T>> {
  if (!footballDataConfigured()) return { data: null, error: null }
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      headers: { 'X-Auth-Token': process.env.FOOTBALL_DATA_API_KEY as string },
      next: { revalidate: revalidateSeconds },
    })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      const error = `football-data.org returned ${res.status} ${res.statusText} for ${path}${
        body ? ` — ${body.slice(0, 200)}` : ''
      }`
      console.error(error)
      return { data: null, error }
    }
    return { data: (await res.json()) as T, error: null }
  } catch (err) {
    const error = `football-data.org request to ${path} failed: ${String(err)}`
    console.error(error)
    return { data: null, error }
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

export async function getCompetitions(): Promise<{ rows: Competition[]; error: string | null }> {
  const { data, error } = await fdFetch<{ competitions: Competition[] }>('/competitions', 60 * 60)
  return { rows: data?.competitions ?? [], error }
}

export async function getStandings(code: string): Promise<{ rows: StandingRow[]; error: string | null }> {
  const { data, error } = await fdFetch<{ standings: { type: string; table: StandingRow[] }[] }>(
    `/competitions/${code}/standings`,
    10 * 60
  )
  const total = data?.standings.find((s) => s.type === 'TOTAL')
  return { rows: total?.table ?? [], error }
}

export async function getMatches(
  code: string,
  status?: 'SCHEDULED' | 'LIVE' | 'FINISHED'
): Promise<{ rows: Match[]; error: string | null }> {
  const qs = status ? `?status=${status}` : ''
  const revalidate = status === 'LIVE' ? 60 : 5 * 60
  const { data, error } = await fdFetch<{ matches: Match[] }>(`/competitions/${code}/matches${qs}`, revalidate)
  return { rows: data?.matches ?? [], error }
}

export async function getTeam(id: number | string): Promise<{ team: TeamDetail | null; error: string | null }> {
  const { data, error } = await fdFetch<TeamDetail>(`/teams/${id}`, 10 * 60)
  return { team: data, error }
}

export async function getTeamMatches(id: number | string): Promise<{ rows: Match[]; error: string | null }> {
  const { data, error } = await fdFetch<{ matches: Match[] }>(`/teams/${id}/matches`, 5 * 60)
  return { rows: (data?.matches ?? []).slice(0, 10), error }
}

export async function getMatch(id: number | string): Promise<{ match: Match | null; error: string | null }> {
  const { data, error } = await fdFetch<Match>(`/matches/${id}`, 60)
  return { match: data, error }
}
