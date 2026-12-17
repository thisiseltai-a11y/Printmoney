// Factual, data-grounded highlight cards computed from a competition's
// standings table — no new data source, no invented narrative. Each insight
// states a real number already present in the table.
import type { StandingRow } from './footballData'

export interface Insight {
  id: string
  title: string
  body: string
  team: StandingRow['team']
}

function formWins(form: string | null): number {
  if (!form) return 0
  return form.split(',').filter((r) => r.trim().toUpperCase() === 'W').length
}

export function computeLeagueInsights(table: StandingRow[], competitionName: string): Insight[] {
  const withGames = table.filter((r) => r.playedGames > 0)
  if (withGames.length === 0) return []

  const insights: Insight[] = []

  const bestForm = withGames
    .filter((r) => r.form)
    .sort((a, b) => formWins(b.form) - formWins(a.form))[0]
  if (bestForm) {
    const wins = formWins(bestForm.form)
    insights.push({
      id: 'form',
      title: `${bestForm.team.name}'s form`,
      body: `${bestForm.team.name} have won ${wins} of their last ${bestForm.form!.split(',').length} ${competitionName} matches.`,
      team: bestForm.team,
    })
  }

  const bestAttack = withGames.slice().sort((a, b) => b.goalsFor / b.playedGames - a.goalsFor / a.playedGames)[0]
  if (bestAttack) {
    const perGame = (bestAttack.goalsFor / bestAttack.playedGames).toFixed(1)
    insights.push({
      id: 'attack',
      title: `${bestAttack.team.name}'s attack`,
      body: `${bestAttack.team.name} are averaging ${perGame} goals per match this season, the most in the ${competitionName}.`,
      team: bestAttack.team,
    })
  }

  const bestDefense = withGames.slice().sort((a, b) => a.goalsAgainst / a.playedGames - b.goalsAgainst / b.playedGames)[0]
  if (bestDefense) {
    const perGame = (bestDefense.goalsAgainst / bestDefense.playedGames).toFixed(1)
    insights.push({
      id: 'defense',
      title: `${bestDefense.team.name}'s defense`,
      body: `${bestDefense.team.name} are conceding just ${perGame} goals per match this season, the fewest in the ${competitionName}.`,
      team: bestDefense.team,
    })
  }

  return insights
}
