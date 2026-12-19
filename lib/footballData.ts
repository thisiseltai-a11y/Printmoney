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

async function fdFetch<T>(
  path: string,
  revalidateSeconds: number,
  extraHeaders?: Record<string, string>
): Promise<FdOutcome<T>> {
  if (!footballDataConfigured()) return { data: null, error: null }
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      headers: {
        'X-Auth-Token': process.env.FOOTBALL_DATA_API_KEY as string,
        ...extraHeaders,
      },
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
  // football-data.org already sends these on every team object; they were
  // just never declared here. Real vendor data, never derived/guessed.
  shortName?: string | null
  tla?: string | null
  crest: string | null
}

// A shorter, still-recognizable display name for tight layouts (compact
// cards, match strips) — the API's own shortName (e.g. "Tottenham" instead
// of "Tottenham Hotspur FC"), never a name we invent ourselves.
export function shortTeamName(team: { name: string; shortName?: string | null }): string {
  return team.shortName || team.name
}

export interface StandingRow {
  position: number
  team: StandingTeam
  playedGames: number
  won: number
  draw: number
  lost: number
  points: number
  goalsFor: number
  goalsAgainst: number
  goalDifference: number
  form: string | null
}

export interface MatchLineupPlayer {
  id: number
  name: string
  position?: string | null
  shirtNumber?: number | null
}

export interface MatchTeam {
  id: number
  name: string
  shortName?: string | null
  tla?: string | null
  crest: string | null
  // Only present on a single match's own detail fetch (GET /matches/{id}),
  // never on a list endpoint — and even there, football-data.org doesn't
  // guarantee a lineup exists for every match (e.g. older or lower-tier
  // fixtures), so treat these as "may be missing," not "always present."
  lineup?: MatchLineupPlayer[]
  bench?: MatchLineupPlayer[]
}

export interface MatchPlayerRef {
  id: number
  name: string
}

export interface MatchGoal {
  minute: number | null
  type: string | null // REGULAR | OWN | PENALTY
  team: { id: number } | null
  scorer: MatchPlayerRef | null
  assist: MatchPlayerRef | null
}

export interface MatchBooking {
  minute: number | null
  team: { id: number } | null
  player: MatchPlayerRef | null
  card: string | null // YELLOW_CARD | RED_CARD | YELLOW_RED_CARD
}

export interface MatchSubstitution {
  minute: number | null
  team: { id: number } | null
  playerOut: MatchPlayerRef | null
  playerIn: MatchPlayerRef | null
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
    halfTime?: { home: number | null; away: number | null }
  }
  competition?: { id: number; name: string; emblem: string | null }
  venue?: string | null
  // Live elapsed-minute clock, per football-data.org's own v4 docs sample
  // (docs.football-data.org/general/v4/match.html shows "minute": 90,
  // "injuryTime": 7 on a finished match) — only confirmed from that
  // documentation, not yet seen on a real IN_PLAY response (this sandbox
  // can't reach football-data.org). The docs also note fields like this
  // are only guaranteed on a single-match request, not list endpoints, so
  // this is deliberately not relied on anywhere list-based (e.g. the
  // Live Now rail) — only on the match detail page's own getMatch() call.
  minute?: number | null
  injuryTime?: number | null
  // Only populated on a single match's own detail fetch — see MatchTeam's
  // lineup/bench note above. No possession or shot data exists in this
  // API at any price, so there is deliberately no field for it here.
  goals?: MatchGoal[]
  bookings?: MatchBooking[]
  substitutions?: MatchSubstitution[]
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
  // Matches getMatch()'s 20s window — the Live Now rail and a single match's
  // own detail page must never show two different stale snapshots of the
  // same live game. (See LiveMatchesRail/LiveMatchView, which poll on top
  // of this so a page sitting open keeps refreshing, not just on reload.)
  const revalidate = status === 'LIVE' ? 20 : 5 * 60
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

// European season convention (mirrors lib/footballDataSync.ts's
// currentSeason()): the 2026/27 season is "season 2026", starting ~July.
export async function getTeamSeasonMatches(id: number | string, season: number): Promise<{ rows: Match[]; error: string | null }> {
  const { data, error } = await fdFetch<{ matches: Match[] }>(
    `/teams/${id}/matches?status=FINISHED&dateFrom=${season}-07-01&dateTo=${toDateParam(new Date())}`,
    5 * 60
  )
  const rows = (data?.matches ?? []).slice().sort((a, b) => new Date(b.utcDate).getTime() - new Date(a.utcDate).getTime())
  return { rows, error }
}

function toDateParam(d: Date): string {
  return d.toISOString().slice(0, 10)
}

// football-data.org marks a fixture SCHEDULED when only the date is known
// and TIMED once kickoff time is confirmed — most real-world fixtures a few
// days to a couple weeks out are TIMED, not SCHEDULED. Filtering on
// status=SCHEDULED alone (the previous version of both functions below)
// silently dropped almost every real upcoming match. Fetching the date
// window with no status filter and excluding only the terminal statuses
// client-side is the fix: "upcoming" means "not decided yet", not "one
// specific status value".
//
// LIVE_STATUSES must also be excluded here, not just TERMINAL_STATUSES: a
// fixture that kicked off stays IN_PLAY/PAUSED (never terminal) until full
// time, so without this a match shows up in both getLiveMatches() and
// getUpcomingLeagueMatches() at once — the homepage rendered it as both
// "Live Now" and, with its original kickoff time, "Next Up".
// Exported so client components (e.g. LiveMatchView's polling loop) can
// reuse the exact same status classification instead of redeclaring it.
export const TERMINAL_STATUSES = new Set(['FINISHED', 'POSTPONED', 'CANCELLED', 'SUSPENDED', 'AWARDED'])
export const LIVE_STATUSES = new Set(['IN_PLAY', 'PAUSED'])
function isUpcoming(m: Match): boolean {
  return !TERMINAL_STATUSES.has(m.status) && !LIVE_STATUSES.has(m.status)
}

// football-data.org's own ordering/limit behavior for /teams/{id}/matches
// without explicit filters isn't reliable enough to trust blindly (the
// window could miss an upcoming fixture further out than expected) — so
// this fetches matches in a bounded date window and sorts/slices/filters
// client-side instead of trusting the API's default order.
export async function getUpcomingMatches(id: number | string): Promise<{ rows: Match[]; error: string | null }> {
  const today = new Date()
  const twoMonthsOut = new Date(today)
  twoMonthsOut.setDate(twoMonthsOut.getDate() + 60)

  const { data, error } = await fdFetch<{ matches: Match[] }>(
    `/teams/${id}/matches?dateFrom=${toDateParam(today)}&dateTo=${toDateParam(twoMonthsOut)}`,
    5 * 60
  )
  const rows = (data?.matches ?? [])
    .filter(isUpcoming)
    .slice()
    .sort((a, b) => new Date(a.utcDate).getTime() - new Date(b.utcDate).getTime())
    .slice(0, 5)
  return { rows, error }
}

// FINISHED is an exact, unambiguous status (unlike SCHEDULED/TIMED above),
// so this can filter on it directly — used for "recently resolved"
// sections and for sweeping finished matches for prediction resolution.
export async function getRecentFinishedMatches(code: string, days = 3): Promise<{ rows: Match[]; error: string | null }> {
  const today = new Date()
  const windowStart = new Date(today)
  windowStart.setDate(windowStart.getDate() - days)

  const { data, error } = await fdFetch<{ matches: Match[] }>(
    `/competitions/${code}/matches?status=FINISHED&dateFrom=${toDateParam(windowStart)}&dateTo=${toDateParam(today)}`,
    5 * 60
  )
  const rows = (data?.matches ?? []).slice().sort((a, b) => new Date(b.utcDate).getTime() - new Date(a.utcDate).getTime())
  return { rows, error }
}

// Mirrors the per-team getUpcomingMatches above: explicit dateFrom/dateTo
// and client-side sort/slice/filter, never trusting the API's default
// ordering/limit for a competition-wide matches list either.
export async function getUpcomingLeagueMatches(code: string, days = 5): Promise<{ rows: Match[]; error: string | null }> {
  const today = new Date()
  const windowEnd = new Date(today)
  windowEnd.setDate(windowEnd.getDate() + days)

  const { data, error } = await fdFetch<{ matches: Match[] }>(
    `/competitions/${code}/matches?dateFrom=${toDateParam(today)}&dateTo=${toDateParam(windowEnd)}`,
    5 * 60
  )
  const rows = (data?.matches ?? [])
    .filter(isUpcoming)
    .slice()
    .sort((a, b) => new Date(a.utcDate).getTime() - new Date(b.utcDate).getTime())
  return { rows, error }
}

// Mirrors components/layout/Sidebar.tsx's COMPETITIONS list. Exported so new
// pages (teams/leagues index, matchup tool) can reuse the same 3-competition
// scope instead of redeclaring it.
export const SUPPORTED_COMPETITIONS = [
  { code: 'PL', name: 'Premier League' },
  { code: 'PD', name: 'La Liga' },
  { code: 'CL', name: 'Champions League' },
]

export interface TeamStanding {
  competitionCode: string
  competitionName: string
  row: StandingRow
  // The full table, so a team's goals for/against can be ranked against its
  // competition rather than compared to some made-up absolute scale.
  table: StandingRow[]
}

// Checks each of our 3 competitions' tables for this team — cheap (3
// already-cached requests) and avoids a 4th football-data.org endpoint.
export async function getTeamStanding(teamId: number): Promise<{ standing: TeamStanding | null; error: string | null }> {
  const results = await Promise.all(SUPPORTED_COMPETITIONS.map((c) => getStandings(c.code)))
  const errors = results.map((r) => r.error).filter((e): e is string => !!e)

  for (let i = 0; i < results.length; i++) {
    const row = results[i].rows.find((r) => r.team.id === teamId)
    if (row) {
      return {
        standing: {
          competitionCode: SUPPORTED_COMPETITIONS[i].code,
          competitionName: SUPPORTED_COMPETITIONS[i].name,
          row,
          table: results[i].rows,
        },
        error: null,
      }
    }
  }

  return { standing: null, error: errors[0] ?? null }
}

// Across all supported competitions at once — used by the Live Matches
// page/strip, where "what's live right now" matters more than which
// competition it's in.
export async function getLiveMatches(): Promise<{ rows: Match[]; error: string | null }> {
  const results = await Promise.all(SUPPORTED_COMPETITIONS.map((c) => getMatches(c.code, 'LIVE')))
  const rows = results.flatMap((r) => r.rows).sort((a, b) => new Date(a.utcDate).getTime() - new Date(b.utcDate).getTime())
  const error = results.map((r) => r.error).find((e) => !!e) ?? null
  return { rows, error }
}

// 20s (not the longer 5-10min windows used elsewhere in this file) so
// LiveMatchView's client polling (app/matches/[id]/page.tsx) can surface a
// goal within well under a minute of it happening, not just on its next
// 60s tick. Still one real football-data.org request per match per 20s no
// matter how many people are watching it — see app/api/matches/[id]/route.ts.
export async function getMatch(id: number | string): Promise<{ match: Match | null; error: string | null }> {
  // X-Unfold-Bookings: football-data.org's documented header for this
  // endpoint controlling whether a player's booking history is "unfolded"
  // into separate entries. Without it we were only ever rendering whatever
  // the API returned un-unfolded — a plausible explanation for a player
  // whose card later upgraded (second yellow -> red) showing only the
  // first, lower card: the follow-up event may not have been a separate
  // array entry at all. This sandbox can't reach football-data.org to
  // confirm the exact default/unfolded shapes, so treat this as a
  // defensive fix, not a verified one — MatchTimeline already renders every
  // entry in `bookings[]` independently with no dedup, so if unfolding adds
  // entries, they'll show up correctly with no further changes needed.
  const { data, error } = await fdFetch<Match>(`/matches/${id}`, 20, { 'X-Unfold-Bookings': 'true' })
  return { match: data, error }
}

// The deterministic "is this season actually over" check the prediction
// generation engine uses before resolving any league-winner/top-four/
// relegation prediction — never resolve off a table that still has games
// left to play. Fetches the whole competition's match list (cached 5 min,
// same as getMatches) and confirms nothing is left in a non-terminal state.
export async function isSeasonComplete(code: string): Promise<{ complete: boolean; error: string | null }> {
  const { rows, error } = await getMatches(code)
  if (rows.length === 0) return { complete: false, error }
  const complete = rows.every((m) => TERMINAL_STATUSES.has(m.status))
  return { complete, error }
}
