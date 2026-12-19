// Pure derivations from already-fetched data (standings + a team's
// season-to-date finished matches) — no network calls here. Built for the
// team dashboard: form, season overview, home/away split, a goals trend,
// and a few "percent of recent matches" trends.
//
// The "Team Performance" radar (attack/defense/form/home form/away form/win
// rate) is our own composite, not an industry-standard player/team rating —
// football-data.org has no advanced tracking data (shots, xG, duels) to
// build a real attack/defense rating from, so attack/defense here are this
// team's goals-for/against **percentile rank within its own competition's
// table this season** (a real, grounded comparison), not an absolute score.
import type { Match, TeamStanding, StandingRow } from './footballData'

export type MatchResult = 'W' | 'D' | 'L'

export interface FormMatch extends Match {
  result: MatchResult | null
}

export function resultFor(match: Match, teamId: number): MatchResult | null {
  const { home, away } = match.score.fullTime
  if (home === null || away === null) return null
  const isHome = match.homeTeam.id === teamId
  const teamGoals = isHome ? home : away
  const oppGoals = isHome ? away : home
  if (teamGoals > oppGoals) return 'W'
  if (teamGoals < oppGoals) return 'L'
  return 'D'
}

export function recentForm(seasonMatches: Match[], teamId: number, count = 5): FormMatch[] {
  return seasonMatches.slice(0, count).map((m) => ({ ...m, result: resultFor(m, teamId) }))
}

export interface SeasonOverview {
  wins: number
  draws: number
  losses: number
  goalsFor: number
  goalsAgainst: number
  avgGoalsFor: number
  cleanSheets: number
  playedGames: number
}

// Derived entirely from the match list (not the standings row) so this
// stays correct when the caller passes a filtered subset — a single
// competition, or just home/away matches — rather than the whole season.
export function computeSeasonOverview(seasonMatches: Match[], teamId: number): SeasonOverview {
  let wins = 0
  let draws = 0
  let losses = 0
  let goalsFor = 0
  let goalsAgainst = 0
  let cleanSheets = 0

  for (const m of seasonMatches) {
    const isHome = m.homeTeam.id === teamId
    const gf = (isHome ? m.score.fullTime.home : m.score.fullTime.away) ?? 0
    const ga = (isHome ? m.score.fullTime.away : m.score.fullTime.home) ?? 0
    goalsFor += gf
    goalsAgainst += ga
    if (ga === 0) cleanSheets++
    const result = resultFor(m, teamId)
    if (result === 'W') wins++
    else if (result === 'D') draws++
    else if (result === 'L') losses++
  }

  const playedGames = seasonMatches.length
  return {
    wins,
    draws,
    losses,
    goalsFor,
    goalsAgainst,
    avgGoalsFor: playedGames > 0 ? goalsFor / playedGames : 0,
    cleanSheets,
    playedGames,
  }
}

export interface VenueSplit {
  played: number
  wins: number
  winRate: number
  goalsFor: number
  goalsPerMatch: number
  cleanSheets: number
  points: number
  pointsPerMatch: number
}

function computeSplit(matches: Match[], teamId: number, venue: 'home' | 'away'): VenueSplit {
  const filtered = matches.filter((m) => (venue === 'home' ? m.homeTeam.id : m.awayTeam.id) === teamId)
  let wins = 0
  let goalsFor = 0
  let cleanSheets = 0
  let points = 0

  for (const m of filtered) {
    const isHome = venue === 'home'
    const gf = (isHome ? m.score.fullTime.home : m.score.fullTime.away) ?? 0
    const ga = (isHome ? m.score.fullTime.away : m.score.fullTime.home) ?? 0
    goalsFor += gf
    if (ga === 0) cleanSheets++
    if (gf > ga) {
      wins++
      points += 3
    } else if (gf === ga) {
      points += 1
    }
  }

  const played = filtered.length
  return {
    played,
    wins,
    winRate: played > 0 ? (wins / played) * 100 : 0,
    goalsFor,
    goalsPerMatch: played > 0 ? goalsFor / played : 0,
    cleanSheets,
    points,
    pointsPerMatch: played > 0 ? points / played : 0,
  }
}

export function computeHomeAwaySplit(seasonMatches: Match[], teamId: number): { home: VenueSplit; away: VenueSplit } {
  return { home: computeSplit(seasonMatches, teamId, 'home'), away: computeSplit(seasonMatches, teamId, 'away') }
}

export interface TrendPoint {
  matchId: number
  label: string
  goalsFor: number
  goalsAgainst: number
}

// Oldest-first, so a line chart reads left-to-right chronologically.
export function performanceTrend(seasonMatches: Match[], teamId: number, count = 10): TrendPoint[] {
  return seasonMatches
    .slice(0, count)
    .slice()
    .reverse()
    .map((m) => {
      const isHome = m.homeTeam.id === teamId
      const goalsFor = (isHome ? m.score.fullTime.home : m.score.fullTime.away) ?? 0
      const goalsAgainst = (isHome ? m.score.fullTime.away : m.score.fullTime.home) ?? 0
      const opponent = isHome ? m.awayTeam.name : m.homeTeam.name
      return { matchId: m.id, label: opponent.split(' ')[0], goalsFor, goalsAgainst }
    })
}

export interface KeyMatchTrends {
  sampleSize: number
  over15Pct: number
  over25Pct: number
  bttsPct: number
  cleanSheetPct: number
}

export function computeKeyMatchTrends(seasonMatches: Match[], teamId: number, count = 10): KeyMatchTrends {
  const slice = seasonMatches.slice(0, count)
  const n = slice.length
  if (n === 0) return { sampleSize: 0, over15Pct: 0, over25Pct: 0, bttsPct: 0, cleanSheetPct: 0 }

  let over15 = 0
  let over25 = 0
  let btts = 0
  let cleanSheet = 0

  for (const m of slice) {
    const { home, away } = m.score.fullTime
    if (home === null || away === null) continue
    if (home + away > 1.5) over15++
    if (home + away > 2.5) over25++
    if (home > 0 && away > 0) btts++
    const isHome = m.homeTeam.id === teamId
    const conceded = isHome ? away : home
    if (conceded === 0) cleanSheet++
  }

  return {
    sampleSize: n,
    over15Pct: (over15 / n) * 100,
    over25Pct: (over25 / n) * 100,
    bttsPct: (btts / n) * 100,
    cleanSheetPct: (cleanSheet / n) * 100,
  }
}

// League-wide version of computeKeyMatchTrends above — same KeyMatchTrends
// shape (so the existing KeyMatchTrends component renders it unchanged), but
// computed across a whole competition's recent matches rather than one
// team's. "Clean sheet" here means "at least one side kept a clean sheet in
// the match" (there's no single team to key it to at league scope).
export function computeLeagueKeyTrends(matches: Match[], count = 10): KeyMatchTrends {
  const slice = matches.slice(0, count)
  const n = slice.length
  if (n === 0) return { sampleSize: 0, over15Pct: 0, over25Pct: 0, bttsPct: 0, cleanSheetPct: 0 }

  let over15 = 0
  let over25 = 0
  let btts = 0
  let cleanSheet = 0

  for (const m of slice) {
    const { home, away } = m.score.fullTime
    if (home === null || away === null) continue
    if (home + away > 1.5) over15++
    if (home + away > 2.5) over25++
    if (home > 0 && away > 0) btts++
    if (home === 0 || away === 0) cleanSheet++
  }

  return {
    sampleSize: n,
    over15Pct: (over15 / n) * 100,
    over25Pct: (over25 / n) * 100,
    bttsPct: (btts / n) * 100,
    cleanSheetPct: (cleanSheet / n) * 100,
  }
}

export interface RadarMetrics {
  attack: number
  defense: number
  form: number
  homeForm: number
  awayForm: number
  winRate: number
}

// Rank `value` against `all` as a 0-100 percentile (100 = best in the
// competition). `higherIsBetter` false inverts the ranking (fewer goals
// conceded = better defense).
function percentileRank(value: number, all: number[], higherIsBetter: boolean): number {
  if (all.length <= 1) return 50
  const oriented = higherIsBetter ? value : -value
  const orientedAll = all.map((v) => (higherIsBetter ? v : -v))
  const countAtOrBelow = orientedAll.filter((v) => v <= oriented).length
  return Math.round((countAtOrBelow / orientedAll.length) * 100)
}

export function computeRadarMetrics(
  standing: TeamStanding,
  homeSplit: VenueSplit,
  awaySplit: VenueSplit,
  recent: FormMatch[]
): RadarMetrics {
  const { row, table } = standing
  const attack = percentileRank(
    row.goalsFor,
    table.map((r) => r.goalsFor),
    true
  )
  const defense = percentileRank(
    row.goalsAgainst,
    table.map((r) => r.goalsAgainst),
    false
  )
  const winRate = row.playedGames > 0 ? (row.won / row.playedGames) * 100 : 0
  const formPoints = recent.reduce((sum, m) => sum + (m.result === 'W' ? 3 : m.result === 'D' ? 1 : 0), 0)
  const form = recent.length > 0 ? (formPoints / (recent.length * 3)) * 100 : 0

  return { attack, defense, form, homeForm: homeSplit.winRate, awayForm: awaySplit.winRate, winRate }
}

// ---- Prediction card "BackYourTake Insight" ---------------------------
// Both builders below only format numbers that are already real and
// already fetched for the page they're used on — no new network/DB calls,
// no projection or probability of any kind. Each result carries its own
// sample-size note, and callers always render the fixed "not a guarantee"
// disclaimer alongside it (see components/predictions/MatchInsight.tsx).

export interface InsightLine {
  label: string
  value: string
}

export function ordinal(n: number): string {
  const rem100 = n % 100
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`
  switch (n % 10) {
    case 1:
      return `${n}st`
    case 2:
      return `${n}nd`
    case 3:
      return `${n}rd`
    default:
      return `${n}th`
  }
}

// Lightweight form, for cards that only have standings in scope (the
// Discover grid, the featured hero) — league position, season record, and
// the API's own recent-form string when this competition provides one.
export function buildStandingsInsight(
  home: StandingRow | undefined,
  away: StandingRow | undefined,
  homeLabel: string,
  awayLabel: string
): { lines: InsightLine[]; sampleNote: string } | null {
  if (!home || !away) return null
  const describe = (row: StandingRow) =>
    `${ordinal(row.position)} place, ${row.points} pts (${row.won}W ${row.draw}D ${row.lost}L)${row.form ? ` · recent: ${row.form}` : ''}`
  return {
    lines: [
      { label: homeLabel, value: describe(home) },
      { label: awayLabel, value: describe(away) },
    ],
    sampleNote: `Based on ${home.playedGames} and ${away.playedGames} games played this season.`,
  }
}

// Richer form, for the match-detail page — it already computes each
// team's season overview + home/away split for the Team Comparison block,
// so this just formats those same numbers. headToHeadMatches should be
// the subset of the home team's own season-match list already fetched for
// that block, filtered down to finished meetings against this specific
// opponent — a real (if often small) sample, never a new query.
export function buildHeadToHeadInsight(params: {
  homeLabel: string
  awayLabel: string
  homeOverview: SeasonOverview
  awayOverview: SeasonOverview
  homeVenueSplit: VenueSplit
  awayVenueSplit: VenueSplit
  homeTeamId: number
  headToHeadMatches: Match[]
}): { lines: InsightLine[]; sampleNote: string } | null {
  const { homeLabel, awayLabel, homeOverview, awayOverview, homeVenueSplit, awayVenueSplit, homeTeamId, headToHeadMatches } = params
  const lines: InsightLine[] = []

  if (homeOverview.playedGames > 0) {
    lines.push({
      label: homeLabel,
      value: `${homeOverview.wins}W ${homeOverview.draws}D ${homeOverview.losses}L this season · ${Math.round(homeVenueSplit.winRate)}% win rate at home (${homeVenueSplit.played} played)`,
    })
  }
  if (awayOverview.playedGames > 0) {
    lines.push({
      label: awayLabel,
      value: `${awayOverview.wins}W ${awayOverview.draws}D ${awayOverview.losses}L this season · ${Math.round(awayVenueSplit.winRate)}% win rate away (${awayVenueSplit.played} played)`,
    })
  }

  if (headToHeadMatches.length > 0) {
    let w = 0
    let d = 0
    let l = 0
    for (const m of headToHeadMatches) {
      const result = resultFor(m, homeTeamId)
      if (result === 'W') w++
      else if (result === 'D') d++
      else if (result === 'L') l++
    }
    lines.push({
      label: 'Head-to-head this season',
      value: `${homeLabel} ${w}W ${d}D ${l}L vs ${awayLabel} (${headToHeadMatches.length} meeting${headToHeadMatches.length === 1 ? '' : 's'})`,
    })
  }

  if (lines.length === 0) return null
  return {
    lines,
    sampleNote:
      `Season-to-date: ${homeOverview.playedGames} and ${awayOverview.playedGames} matches played` +
      (headToHeadMatches.length > 0 ? `, ${headToHeadMatches.length} head-to-head.` : '.'),
  }
}
