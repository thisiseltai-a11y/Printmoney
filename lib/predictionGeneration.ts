// Deterministic generation + resolution engine for standalone (non-match)
// predictions — league winner, top-four/Champions-League-qualification,
// relegation, rivalry ("finish above"), and points/goals milestones.
//
// Deliberately scoped to PL and La Liga only. Champions League is excluded:
// getStandings() only returns the first 'TOTAL'-typed table from the
// standings endpoint, which during CL's group stage is one group
// mislabeled as the whole competition, and during the knockout stage
// doesn't exist at all — so league-position templates would silently
// generate wrong answers for CL. A "Champions League winner" template
// needs a verified stage/final-match signal this API tier's shape has
// never been confirmed to provide (this sandbox can't reach
// football-data.org) — deferred rather than guessed, per the plan.
//
// Every formula here is arithmetic over real standings/stat data — no AI,
// no invented numbers, matching "use deterministic programming logic
// wherever possible."
import { getSupabase, dbConfigured } from './supabase'
import { getStandings, getMatches, SUPPORTED_COMPETITIONS, isSeasonComplete } from './footballData'
import type { StandingRow } from './footballData'
import { searchPlayers } from './playerStats'
import { currentSeason, getCompetitionSyncStatus } from './footballDataSync'

export const GENERATION_COMPETITIONS = ['PL', 'PD'] as const

export interface TemplateDef {
  key: string
  label: string
  category: 'season' | 'player'
}

export const TEMPLATE_DEFS: TemplateDef[] = [
  { key: 'league_winner', label: 'League winner', category: 'season' },
  { key: 'top_four', label: 'Top four / Champions League qualification', category: 'season' },
  { key: 'relegation', label: 'Relegation', category: 'season' },
  { key: 'finish_above_rival', label: 'Rivalry — finish above', category: 'season' },
  { key: 'team_milestone', label: 'Team points milestone', category: 'season' },
  { key: 'player_milestone', label: 'Player goal milestone', category: 'player' },
]

export interface TemplateConfig {
  key: string
  label: string
  category: string
  enabled: boolean
  maxPerRun: number
  minScore: number
}

const DEFAULT_CONFIG = { enabled: true, maxPerRun: 5, minScore: 0.15 }

// Reads the admin-editable template config, seeding rows for any template
// the dashboard hasn't touched yet — so /admin/templates always has
// something real to show/toggle without a separate seed script.
export async function getTemplateConfigs(): Promise<Map<string, TemplateConfig>> {
  const map = new Map<string, TemplateConfig>()
  if (!dbConfigured()) {
    for (const def of TEMPLATE_DEFS) map.set(def.key, { ...def, ...DEFAULT_CONFIG })
    return map
  }

  const supabase = getSupabase()
  const { data } = await supabase.from('prediction_templates').select('*')
  const existing = new Map((data ?? []).map((r) => [r.key as string, r]))

  const missing = TEMPLATE_DEFS.filter((def) => !existing.has(def.key))
  if (missing.length > 0) {
    await supabase.from('prediction_templates').insert(
      missing.map((def) => ({
        key: def.key,
        label: def.label,
        category: def.category,
        enabled: DEFAULT_CONFIG.enabled,
        max_per_run: DEFAULT_CONFIG.maxPerRun,
        min_score: DEFAULT_CONFIG.minScore,
      }))
    )
  }

  for (const def of TEMPLATE_DEFS) {
    const row = existing.get(def.key)
    map.set(def.key, {
      key: def.key,
      label: def.label,
      category: def.category,
      enabled: row ? row.enabled : DEFAULT_CONFIG.enabled,
      maxPerRun: row ? row.max_per_run : DEFAULT_CONFIG.maxPerRun,
      minScore: row ? row.min_score : DEFAULT_CONFIG.minScore,
    })
  }
  return map
}

// ---- Candidate scoring -----------------------------------------------

function competitionName(code: string): string {
  return SUPPORTED_COMPETITIONS.find((c) => c.code === code)?.name ?? code
}

function remainingGames(row: StandingRow, totalTeams: number): number {
  return Math.max(0, (totalTeams - 1) * 2 - row.playedGames)
}

function maxPossiblePoints(row: StandingRow, totalTeams: number): number {
  return row.points + remainingGames(row, totalTeams) * 3
}

// A deterministic "how genuinely open is this?" ranking score in [0, 1] —
// peaks when the gap toward some bar is a real-but-plausible ask given
// what's mathematically left to play for, and falls toward 0 for both
// near-certainties and near-impossibilities. This is a ranking heuristic
// this engine uses to pick which real, already-possible questions are
// worth asking — not a probability estimate, and never AI-derived.
function closenessScore(ratio: number): number {
  const ideal = 0.55
  const spread = 0.6
  return Math.max(0, 1 - Math.abs(ratio - ideal) / spread)
}

// closenessScore alone is a trap early in a season: with most of the
// fixture list still to play, the points-gap-vs-remaining-games ratio
// treats almost any outcome as "mathematically still live" — including an
// elite team sitting 2nd being asked about relegation, or a mid-table side
// being asked about the title. That's mathematically true but not a
// genuinely relevant question yet. This dampens the score by how many
// table places the team currently sits from the boundary the question is
// actually about (1st for the title, the top-4 line, the drop-zone line) —
// at the boundary itself the factor is 1 and does nothing; a team several
// places removed gets scored toward 0 regardless of how much season is
// left, so "obvious" outcomes get filtered out even when they're still
// technically possible on points alone.
function positionProximityFactor(position: number, boundaryPosition: number, totalTeams: number): number {
  const gap = Math.abs(position - boundaryPosition)
  const scale = Math.max(2, totalTeams / 3)
  return Math.max(0, 1 - gap / scale)
}

export interface GeneratedCandidate {
  templateKey: string
  category: 'season' | 'player'
  dedupeKey: string
  title: string
  resolutionCriteria: string
  options: string[]
  competitionCode: string
  season: number
  relatedTeamId?: number
  relatedPlayerId?: number
  params?: Record<string, unknown>
  closesAt: string
  score: number
}

function leagueWinnerCandidates(table: StandingRow[], code: string, season: number, closesAt: string): GeneratedCandidate[] {
  if (table.length === 0) return []
  const totalTeams = table.length
  const leaderPoints = table[0].points
  const name = competitionName(code)
  const out: GeneratedCandidate[] = []

  for (const row of table) {
    const remaining = remainingGames(row, totalTeams)
    const gap = leaderPoints - row.points
    if (gap > remaining * 3) continue // mathematically out of the title race
    const ratio = remaining === 0 ? 0 : gap / (remaining * 3)
    out.push({
      templateKey: 'league_winner',
      category: 'season',
      dedupeKey: `team:${row.team.id}:${code}:${season}:league_winner`,
      title: `Will ${row.team.name} win the ${name} this season?`,
      resolutionCriteria: `Resolved from the final ${name} standings — Yes if ${row.team.name} finishes 1st.`,
      options: ['Yes', 'No'],
      competitionCode: code,
      season,
      relatedTeamId: row.team.id,
      closesAt,
      score: closenessScore(ratio) * positionProximityFactor(row.position, 1, totalTeams),
    })
  }
  return out
}

function topFourCandidates(table: StandingRow[], code: string, season: number, closesAt: string): GeneratedCandidate[] {
  if (table.length < 5) return []
  const totalTeams = table.length
  const name = competitionName(code)
  const fourthPoints = table[3].points
  const fifthCeiling = maxPossiblePoints(table[4], totalTeams)
  const out: GeneratedCandidate[] = []

  table.forEach((row, idx) => {
    const remaining = remainingGames(row, totalTeams)
    let ratio: number
    if (idx <= 3) {
      if (row.points > fifthCeiling) return // certainly safe — not a real question
      ratio = remaining === 0 ? 0 : (fifthCeiling - row.points) / Math.max(1, remaining * 3)
    } else {
      const ceiling = maxPossiblePoints(row, totalTeams)
      if (ceiling < fourthPoints) return // mathematically out already
      ratio = remaining === 0 ? 0 : (fourthPoints - row.points) / Math.max(1, remaining * 3)
    }
    out.push({
      templateKey: 'top_four',
      category: 'season',
      dedupeKey: `team:${row.team.id}:${code}:${season}:top_four`,
      title: `Will ${row.team.name} finish in the top four of the ${name}?`,
      resolutionCriteria: `Resolved from the final ${name} standings — Yes if ${row.team.name} finishes in the top 4 (the automatic Champions League qualification spots for this league).`,
      options: ['Yes', 'No'],
      competitionCode: code,
      season,
      relatedTeamId: row.team.id,
      closesAt,
      score: closenessScore(Math.abs(ratio)) * positionProximityFactor(row.position, 4, totalTeams),
    })
  })
  return out
}

function relegationCandidates(table: StandingRow[], code: string, season: number, closesAt: string): GeneratedCandidate[] {
  if (table.length < 5) return []
  const totalTeams = table.length
  const name = competitionName(code)
  const safeCutoff = table[totalTeams - 4] // last safe team
  const dropZoneEntry = table[totalTeams - 3] // first relegated team
  const safePoints = safeCutoff.points
  const dropCeiling = maxPossiblePoints(dropZoneEntry, totalTeams)
  const out: GeneratedCandidate[] = []

  table.forEach((row, idx) => {
    const remaining = remainingGames(row, totalTeams)
    let ratio: number
    if (idx >= totalTeams - 3) {
      const ceiling = maxPossiblePoints(row, totalTeams)
      if (ceiling < safePoints) return // already certainly relegated
      ratio = remaining === 0 ? 0 : (safePoints - row.points) / Math.max(1, remaining * 3)
    } else {
      if (row.points > dropCeiling) return // certainly safe
      ratio = remaining === 0 ? 0 : (dropCeiling - row.points) / Math.max(1, remaining * 3)
    }
    out.push({
      templateKey: 'relegation',
      category: 'season',
      dedupeKey: `team:${row.team.id}:${code}:${season}:relegation`,
      title: `Will ${row.team.name} be relegated from the ${name} this season?`,
      resolutionCriteria: `Resolved from the final ${name} standings — Yes if ${row.team.name} finishes in the bottom 3.`,
      options: ['Yes', 'No'],
      competitionCode: code,
      season,
      relatedTeamId: row.team.id,
      closesAt,
      score: closenessScore(Math.abs(ratio)) * positionProximityFactor(row.position, totalTeams - 3, totalTeams),
    })
  })
  return out
}

// A small, hardcoded set of well-known rivalries per competition — matched
// against standings team names as a case-sensitive substring (same
// approach as footballDataSync.ts's FEATURED_TEAM_NAME_FRAGMENTS).
const RIVALRIES: Record<string, [string, string][]> = {
  PL: [
    ['Arsenal', 'Tottenham'],
    ['Liverpool', 'Everton'],
    ['Manchester United', 'Manchester City'],
    ['Manchester United', 'Liverpool'],
    ['Chelsea', 'Tottenham'],
  ],
  PD: [
    ['Real Madrid', 'Barcelona'],
    ['Atlético Madrid', 'Real Madrid'],
    ['Sevilla', 'Real Betis'],
  ],
}

function findTeam(table: StandingRow[], fragment: string): StandingRow | undefined {
  return table.find((r) => r.team.name.includes(fragment))
}

function rivalryCandidates(table: StandingRow[], code: string, season: number, closesAt: string): GeneratedCandidate[] {
  const pairs = RIVALRIES[code]
  if (!pairs) return []
  const totalTeams = table.length
  const name = competitionName(code)
  const out: GeneratedCandidate[] = []
  const seen = new Set<string>()

  for (const [a, b] of pairs) {
    const teamA = findTeam(table, a)
    const teamB = findTeam(table, b)
    if (!teamA || !teamB || teamA.team.id === teamB.team.id) continue
    const pairKey = [teamA.team.id, teamB.team.id].sort().join(':')
    if (seen.has(pairKey)) continue
    seen.add(pairKey)

    // Ask about the currently-trailing side catching up — the genuinely
    // uncertain framing, rather than asking the leading side to hold on.
    const [trailing, leading] = teamA.position > teamB.position ? [teamA, teamB] : [teamB, teamA]
    const ceiling = maxPossiblePoints(trailing, totalTeams)
    if (ceiling <= leading.points) continue // mathematically impossible to catch up

    const remaining = remainingGames(trailing, totalTeams)
    const gap = leading.points - trailing.points
    const ratio = remaining === 0 ? 0 : gap / Math.max(1, remaining * 3)

    out.push({
      templateKey: 'finish_above_rival',
      category: 'season',
      dedupeKey: `team:${trailing.team.id}:rival:${leading.team.id}:${code}:${season}:finish_above_rival`,
      title: `Will ${trailing.team.name} finish above ${leading.team.name} this season?`,
      resolutionCriteria: `Resolved from the final ${name} standings — Yes if ${trailing.team.name} finishes in a higher league position than ${leading.team.name}.`,
      options: ['Yes', 'No'],
      competitionCode: code,
      season,
      relatedTeamId: trailing.team.id,
      params: { rivalTeamId: leading.team.id },
      closesAt,
      score: closenessScore(ratio) * positionProximityFactor(trailing.position, leading.position, totalTeams),
    })
  }
  return out
}

const POINTS_MILESTONES = [40, 50, 60, 70, 80, 90, 100]

function teamMilestoneCandidates(table: StandingRow[], code: string, season: number, closesAt: string): GeneratedCandidate[] {
  const totalTeams = table.length
  const name = competitionName(code)
  const out: GeneratedCandidate[] = []

  for (const row of table) {
    const remaining = remainingGames(row, totalTeams)
    if (remaining === 0) continue
    const maxPts = maxPossiblePoints(row, totalTeams)
    let best: { threshold: number; score: number } | null = null
    for (const threshold of POINTS_MILESTONES) {
      if (threshold <= row.points || threshold > maxPts) continue
      const ratio = (threshold - row.points) / (remaining * 3)
      const score = closenessScore(ratio)
      if (!best || score > best.score) best = { threshold, score }
    }
    if (!best) continue
    out.push({
      templateKey: 'team_milestone',
      category: 'season',
      dedupeKey: `team:${row.team.id}:${code}:${season}:team_milestone:${best.threshold}`,
      title: `Will ${row.team.name} reach ${best.threshold} points this season?`,
      resolutionCriteria: `Resolved from the ${name} standings — Yes as soon as ${row.team.name} reaches ${best.threshold} points, No once the season ends below it.`,
      options: ['Yes', 'No'],
      competitionCode: code,
      season,
      relatedTeamId: row.team.id,
      params: { metric: 'points', threshold: best.threshold },
      closesAt,
      score: best.score,
    })
  }
  return out
}

// Deliberately generous and documented as a heuristic, not a real
// projection model — just enough to tell "still plausible" apart from
// "mathematically impossible" and "already a lock" for ranking purposes.
const ASSUMED_MAX_GOALS_PER_GAME = 1.0
const GOAL_MILESTONES = [10, 15, 20, 25, 30, 35, 40]

async function playerMilestoneCandidates(table: StandingRow[], code: string, season: number, closesAt: string): Promise<GeneratedCandidate[]> {
  const { rows: players } = await searchPlayers({ competitionCode: code, season, sortBy: 'goals', limit: 20 })
  const byTeam = new Map(table.map((r) => [r.team.id, r]))
  const totalTeams = table.length
  const name = competitionName(code)
  const out: GeneratedCandidate[] = []

  for (const player of players) {
    if (player.goals <= 0 || !player.team_id) continue
    const teamRow = byTeam.get(player.team_id)
    if (!teamRow) continue
    const remaining = remainingGames(teamRow, totalTeams)
    if (remaining === 0) continue
    const ceiling = player.goals + remaining * ASSUMED_MAX_GOALS_PER_GAME

    let best: { threshold: number; score: number } | null = null
    for (const threshold of GOAL_MILESTONES) {
      if (threshold <= player.goals || threshold > ceiling) continue
      const ratio = (threshold - player.goals) / (remaining * ASSUMED_MAX_GOALS_PER_GAME)
      const score = closenessScore(ratio)
      if (!best || score > best.score) best = { threshold, score }
    }
    if (!best) continue

    out.push({
      templateKey: 'player_milestone',
      category: 'player',
      dedupeKey: `player:${player.player_id}:${code}:${season}:player_milestone:${best.threshold}`,
      title: `Will ${player.player_name} score ${best.threshold} league goals this season?`,
      resolutionCriteria: `Resolved from our tracked ${name} goal tally for ${player.player_name} — Yes as soon as they reach ${best.threshold}, No once the season ends below it.`,
      options: ['Yes', 'No'],
      competitionCode: code,
      season,
      relatedPlayerId: player.player_id,
      params: { metric: 'goals', threshold: best.threshold },
      closesAt,
      score: best.score,
    })
  }
  return out
}

async function getSeasonEndDate(code: string): Promise<string> {
  const { rows } = await getMatches(code)
  if (rows.length === 0) {
    // No fixture data to anchor on — fall back to a conservative ~6-month
    // horizon rather than leaving closes_at unset.
    return new Date(Date.now() + 1000 * 60 * 60 * 24 * 180).toISOString()
  }
  const maxTime = Math.max(...rows.map((m) => new Date(m.utcDate).getTime()))
  return new Date(maxTime).toISOString()
}

// ---- Generation ----------------------------------------------------------

async function publishCandidates(
  candidates: GeneratedCandidate[],
  configs: Map<string, TemplateConfig>
): Promise<{ inserted: number; skipped: number }> {
  if (candidates.length === 0) return { inserted: 0, skipped: 0 }
  const supabase = getSupabase()

  const byTemplate = new Map<string, GeneratedCandidate[]>()
  for (const c of candidates) {
    const list = byTemplate.get(c.templateKey) ?? []
    list.push(c)
    byTemplate.set(c.templateKey, list)
  }

  const toInsert: GeneratedCandidate[] = []
  let skipped = 0
  for (const [key, list] of Array.from(byTemplate.entries())) {
    const config = configs.get(key)
    if (!config || !config.enabled) {
      skipped += list.length
      continue
    }
    const qualifying = list.filter((c) => c.score >= config.minScore).sort((a, b) => b.score - a.score)
    skipped += list.length - qualifying.length
    const chosen = qualifying.slice(0, config.maxPerRun)
    skipped += qualifying.length - chosen.length
    toInsert.push(...chosen)
  }

  if (toInsert.length === 0) return { inserted: 0, skipped }

  // Final duplicate guard — the unique index on dedupe_key is the real
  // enforcement (safe under concurrent runs), this just avoids wasted
  // insert-then-fail round trips in the common case.
  const { data: existing } = await supabase
    .from('predictions')
    .select('dedupe_key')
    .in('dedupe_key', toInsert.map((c) => c.dedupeKey))
  const existingKeys = new Set((existing ?? []).map((r) => r.dedupe_key))
  const fresh = toInsert.filter((c) => !existingKeys.has(c.dedupeKey))
  skipped += toInsert.length - fresh.length

  let inserted = 0
  await Promise.all(
    fresh.map(async (c) => {
      const { data: row, error } = await supabase
        .from('predictions')
        .insert({
          category: c.category,
          template_key: c.templateKey,
          title: c.title,
          resolution_criteria: c.resolutionCriteria,
          resolution_mode: 'automatic',
          competition_code: c.competitionCode,
          related_team_id: c.relatedTeamId ?? null,
          related_player_id: c.relatedPlayerId ?? null,
          season: c.season,
          params: c.params ?? null,
          dedupe_key: c.dedupeKey,
          source: 'template',
          opens_at: new Date().toISOString(),
          closes_at: c.closesAt,
          status: 'open',
        })
        .select('id')
        .single()
      if (error || !row) return
      await supabase.from('prediction_options').insert(c.options.map((label, i) => ({ prediction_id: row.id, label, sort_order: i })))
      inserted++
    })
  )

  return { inserted, skipped }
}

export async function generateSeasonPredictions(): Promise<{ generated: number; skipped: number; errors: string[] }> {
  if (!dbConfigured()) return { generated: 0, skipped: 0, errors: [] }
  const configs = await getTemplateConfigs()
  const season = currentSeason()
  const errors: string[] = []
  let generated = 0
  let skipped = 0

  for (const code of GENERATION_COMPETITIONS) {
    try {
      const { rows: table, error } = await getStandings(code)
      if (error) errors.push(`${code} standings: ${error}`)
      if (table.length === 0) continue

      const closesAt = await getSeasonEndDate(code)
      const candidates: GeneratedCandidate[] = [
        ...leagueWinnerCandidates(table, code, season, closesAt),
        ...topFourCandidates(table, code, season, closesAt),
        ...relegationCandidates(table, code, season, closesAt),
        ...rivalryCandidates(table, code, season, closesAt),
        ...teamMilestoneCandidates(table, code, season, closesAt),
      ]

      // Unlike the templates above (all read live getStandings()), player
      // milestones read our own fd_player_stats, built by the sync pipeline
      // in lib/footballDataSync.ts — so a new one is only generated once
      // that pipeline has actually caught up for this competition. Never
      // guess a fresh prediction off an incomplete/unverified total.
      const syncStatus = await getCompetitionSyncStatus(code)
      const statsVerified = syncStatus.pending === 0 && syncStatus.unverified === 0
      if (statsVerified) {
        candidates.push(...(await playerMilestoneCandidates(table, code, season, closesAt)))
      } else {
        errors.push(
          `${code}: skipped player-milestone generation — stats not yet verified (${syncStatus.pending} pending, ${syncStatus.unverified} unverified)`
        )
      }

      const { inserted, skipped: s } = await publishCandidates(candidates, configs)
      generated += inserted
      skipped += s
    } catch (err) {
      errors.push(`${code}: ${String(err)}`)
    }
  }

  return { generated, skipped, errors }
}

// ---- Resolution ------------------------------------------------------

// Exported for lib/__tests__/predictionGeneration.test.ts — this function is
// pure given its inputs, so it's tested directly rather than through a
// mocked Supabase round trip.
export interface SeasonPredictionRow {
  id: number
  template_key: string
  competition_code: string
  season: number
  related_team_id: number | null
  related_player_id: number | null
  params: Record<string, unknown> | null
  options: { id: number; sort_order: number }[]
}

export type ResolveOutcome = { kind: 'resolved'; winningIndex: number } | { kind: 'flag' } | { kind: 'pending' }

export async function resolveOne(
  row: SeasonPredictionRow,
  table: StandingRow[],
  seasonComplete: boolean,
  statsVerified: boolean,
  getPlayerGoals: () => Promise<Map<number, number>>
): Promise<ResolveOutcome> {
  switch (row.template_key) {
    case 'league_winner': {
      if (!seasonComplete) return { kind: 'pending' }
      if (table.length === 0) return { kind: 'flag' }
      return { kind: 'resolved', winningIndex: table[0].team.id === row.related_team_id ? 0 : 1 }
    }
    case 'top_four': {
      if (!seasonComplete) return { kind: 'pending' }
      if (table.length < 4 || row.related_team_id == null) return { kind: 'flag' }
      const top4 = new Set(table.slice(0, 4).map((r) => r.team.id))
      return { kind: 'resolved', winningIndex: top4.has(row.related_team_id) ? 0 : 1 }
    }
    case 'relegation': {
      if (!seasonComplete) return { kind: 'pending' }
      if (table.length < 3 || row.related_team_id == null) return { kind: 'flag' }
      const dropZone = new Set(table.slice(-3).map((r) => r.team.id))
      return { kind: 'resolved', winningIndex: dropZone.has(row.related_team_id) ? 0 : 1 }
    }
    case 'finish_above_rival': {
      if (!seasonComplete) return { kind: 'pending' }
      const rivalId = row.params?.rivalTeamId as number | undefined
      if (row.related_team_id == null || rivalId == null) return { kind: 'flag' }
      const teamPos = table.find((r) => r.team.id === row.related_team_id)?.position
      const rivalPos = table.find((r) => r.team.id === rivalId)?.position
      if (teamPos == null || rivalPos == null) return { kind: 'flag' }
      return { kind: 'resolved', winningIndex: teamPos < rivalPos ? 0 : 1 }
    }
    case 'team_milestone': {
      const threshold = row.params?.threshold as number | undefined
      if (row.related_team_id == null || threshold == null) return { kind: 'flag' }
      const teamRow = table.find((r) => r.team.id === row.related_team_id)
      if (!teamRow) return seasonComplete ? { kind: 'flag' } : { kind: 'pending' }
      if (teamRow.points >= threshold) return { kind: 'resolved', winningIndex: 0 }
      return seasonComplete ? { kind: 'resolved', winningIndex: 1 } : { kind: 'pending' }
    }
    case 'player_milestone': {
      const threshold = row.params?.threshold as number | undefined
      if (row.related_player_id == null || threshold == null) return { kind: 'flag' }
      // Unlike every other case here, this reads our own fd_player_stats
      // (built by the sync pipeline), not a live football-data.org table —
      // "unverified" can mean either under- or over-counted, so neither a
      // 'Yes' nor a 'No' can be trusted until the pipeline has verified this
      // competition's totals. Never guess off data we can't vouch for.
      if (!statsVerified) return { kind: 'pending' }
      const goalsByPlayer = await getPlayerGoals()
      const goals = goalsByPlayer.get(row.related_player_id)
      if (goals == null) return seasonComplete ? { kind: 'flag' } : { kind: 'pending' }
      if (goals >= threshold) return { kind: 'resolved', winningIndex: 0 }
      return seasonComplete ? { kind: 'resolved', winningIndex: 1 } : { kind: 'pending' }
    }
    default:
      return { kind: 'flag' }
  }
}

const SEASON_TEMPLATE_KEYS = ['league_winner', 'top_four', 'relegation', 'finish_above_rival', 'team_milestone', 'player_milestone']

// Idempotent and per-row transactional: each update is a single conditional
// write guarded by `status = 'open'`, so a concurrent cron + on-demand call
// can't double-resolve the same prediction. Never resolves a season-long
// template off an incomplete table — only team_milestone/player_milestone
// can resolve early, and only once the real threshold is actually met.
// Anything this can't decide confidently goes to 'awaiting_resolution' for
// an administrator, never guessed.
export async function resolveSeasonPredictions(): Promise<{ resolved: number; flagged: number; errors: string[] }> {
  if (!dbConfigured()) return { resolved: 0, flagged: 0, errors: [] }
  const supabase = getSupabase()
  let resolved = 0
  let flagged = 0
  const errors: string[] = []

  for (const code of GENERATION_COMPETITIONS) {
    try {
      const { data } = await supabase
        .from('predictions')
        .select('id, template_key, competition_code, season, related_team_id, related_player_id, params, options:prediction_options!prediction_options_prediction_id_fkey(id, sort_order)')
        .eq('competition_code', code)
        .eq('status', 'open')
        .in('template_key', SEASON_TEMPLATE_KEYS)

      const rows = (data ?? []) as unknown as SeasonPredictionRow[]
      if (rows.length === 0) continue

      const { rows: table, error: standingsError } = await getStandings(code)
      if (standingsError) {
        errors.push(`${code} standings: ${standingsError}`)
        continue
      }
      const { complete: seasonComplete } = await isSeasonComplete(code)
      const syncStatus = await getCompetitionSyncStatus(code)
      const statsVerified = syncStatus.pending === 0 && syncStatus.unverified === 0

      let playerGoals: Map<number, number> | null = null
      const getPlayerGoals = async () => {
        if (!playerGoals) {
          const season = rows[0].season
          const { rows: players } = await searchPlayers({ competitionCode: code, season, sortBy: 'goals', limit: 200 })
          playerGoals = new Map(players.map((p) => [p.player_id, p.goals]))
        }
        return playerGoals
      }

      await Promise.all(
        rows.map(async (row) => {
          const outcome = await resolveOne(row, table, seasonComplete, statsVerified, getPlayerGoals)
          if (outcome.kind === 'resolved') {
            const option = row.options.find((o) => o.sort_order === outcome.winningIndex)
            if (!option) {
              errors.push(`prediction ${row.id}: no option at index ${outcome.winningIndex}`)
              return
            }
            const { error } = await supabase
              .from('predictions')
              .update({ status: 'resolved', resolved_option_id: option.id, resolved_at: new Date().toISOString() })
              .eq('id', row.id)
              .eq('status', 'open')
            if (!error) resolved++
          } else if (outcome.kind === 'flag') {
            const { error } = await supabase.from('predictions').update({ status: 'awaiting_resolution' }).eq('id', row.id).eq('status', 'open')
            if (!error) flagged++
          }
        })
      )
    } catch (err) {
      errors.push(`${code}: ${String(err)}`)
    }
  }

  return { resolved, flagged, errors }
}

// ---- Scheduling glue ---------------------------------------------------

// One generation_runs row per cycle, whoever triggers it — the daily cron
// or the on-demand freshness check below — so "review failed generation
// jobs" in the admin dashboard sees both.
export async function runGenerationCycle(): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  const startedAt = new Date().toISOString()
  const extraErrors: string[] = []

  const gen = await generateSeasonPredictions().catch((err) => {
    extraErrors.push(`generation: ${String(err)}`)
    return { generated: 0, skipped: 0, errors: [] as string[] }
  })
  const res = await resolveSeasonPredictions().catch((err) => {
    extraErrors.push(`resolution: ${String(err)}`)
    return { resolved: 0, flagged: 0, errors: [] as string[] }
  })

  await supabase.from('generation_runs').insert({
    started_at: startedAt,
    finished_at: new Date().toISOString(),
    templates_run: TEMPLATE_DEFS.map((d) => d.key),
    generated_count: gen.generated,
    skipped_count: gen.skipped,
    resolved_count: res.resolved,
    errors: [...gen.errors, ...res.errors, ...extraErrors],
  })
}

const FRESHNESS_WINDOW_HOURS = 20

// Called from Discover's render as a backstop between daily cron runs —
// same spirit as lib/predictions.ts's resolveRecentMatchPredictions. Cheap
// on the common case: one small read gates the expensive generation path,
// so most page views pay nothing extra.
export async function ensureSeasonPredictionsFresh(): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  const { data: lastRun } = await supabase.from('generation_runs').select('started_at').order('started_at', { ascending: false }).limit(1).maybeSingle()

  if (lastRun) {
    const ageHours = (Date.now() - new Date(lastRun.started_at).getTime()) / 36e5
    if (ageHours < FRESHNESS_WINDOW_HOURS) return
  }

  await runGenerationCycle()
}
