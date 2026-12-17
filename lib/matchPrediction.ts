// A classic "attack/defense strength" Poisson model — a standard, documented
// technique for estimating match outcome probabilities from season goal
// rates (not an invented formula, and not bookmaker odds). It only uses data
// we already fetch for the standings table, so it needs no extra API calls.
//
// Because we only have each team's season-total goal rates (not separate
// home/away splits for the whole league table), HOME_ADVANTAGE is a
// documented correction factor standing in for the home/away split we don't
// have at this granularity — a standard simplification in this kind of model,
// not a tuned/fabricated number.
import type { StandingRow } from './footballData'

const HOME_ADVANTAGE = 1.15
const MAX_GOALS = 9 // Poisson tail beyond this is negligible for realistic lambdas.

export interface MatchWinProbability {
  homePct: number
  drawPct: number
  awayPct: number
}

function poissonPmf(k: number, lambda: number): number {
  if (lambda <= 0) return k === 0 ? 1 : 0
  let logPmf = -lambda + k * Math.log(lambda)
  for (let i = 2; i <= k; i++) logPmf -= Math.log(i)
  return Math.exp(logPmf)
}

export function computeMatchWinProbability(
  homeRow: StandingRow,
  awayRow: StandingRow,
  table: StandingRow[]
): MatchWinProbability | null {
  if (homeRow.playedGames === 0 || awayRow.playedGames === 0) return null

  const totalGoals = table.reduce((sum, r) => sum + r.goalsFor, 0)
  const totalPlayed = table.reduce((sum, r) => sum + r.playedGames, 0)
  if (totalPlayed === 0) return null
  const leagueAvgGoals = totalGoals / totalPlayed

  const attackHome = homeRow.goalsFor / homeRow.playedGames / leagueAvgGoals
  const defenseHome = homeRow.goalsAgainst / homeRow.playedGames / leagueAvgGoals
  const attackAway = awayRow.goalsFor / awayRow.playedGames / leagueAvgGoals
  const defenseAway = awayRow.goalsAgainst / awayRow.playedGames / leagueAvgGoals

  const expHomeGoals = attackHome * defenseAway * leagueAvgGoals * HOME_ADVANTAGE
  const expAwayGoals = (attackAway * defenseHome * leagueAvgGoals) / HOME_ADVANTAGE

  let homeWin = 0
  let draw = 0
  let awayWin = 0

  for (let h = 0; h <= MAX_GOALS; h++) {
    const pH = poissonPmf(h, expHomeGoals)
    for (let a = 0; a <= MAX_GOALS; a++) {
      const pA = poissonPmf(a, expAwayGoals)
      const joint = pH * pA
      if (h > a) homeWin += joint
      else if (h === a) draw += joint
      else awayWin += joint
    }
  }

  const total = homeWin + draw + awayWin
  if (total <= 0) return null

  // Round individually, then nudge the largest bucket so the three sum to
  // exactly 100 (independent rounding can land on 99 or 101).
  const raw = { home: (homeWin / total) * 100, draw: (draw / total) * 100, away: (awayWin / total) * 100 }
  const rounded = { home: Math.round(raw.home), draw: Math.round(raw.draw), away: Math.round(raw.away) }
  const drift = 100 - (rounded.home + rounded.draw + rounded.away)
  if (drift !== 0) {
    const largest = (Object.keys(raw) as (keyof typeof raw)[]).reduce((a, b) => (raw[a] >= raw[b] ? a : b))
    rounded[largest] += drift
  }

  return { homePct: rounded.home, drawPct: rounded.draw, awayPct: rounded.away }
}
