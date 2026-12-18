// Core prediction engine: template-based generation for upcoming matches,
// vote casting (server-side locking + one-active-vote enforcement), tally
// reads, and idempotent on-demand resolution from real match results.
//
// Status model: `predictions.status` only ever persists 'open' (set at
// creation), 'resolved', or 'voided' — the irreversible/decided states.
// "Scheduled" / "locked" / "awaiting resolution" are display states derived
// live from `opens_at`/`closes_at`/the underlying match's real status (see
// `getDisplayStatus`), not flipped by a background job — this project's
// Vercel plan only runs cron jobs ~once/day (verified via the Vercel API),
// so nothing here depends on a frequent scheduler. Locking is enforced by
// comparing `now()` to `closes_at` at the moment someone tries to vote, and
// resolution runs whenever a match/prediction is actually viewed (plus the
// existing daily sync cron as a backstop) — the same on-demand, idempotent
// pattern lib/footballDataSync.ts already uses for stat aggregation.

import { getSupabase, dbConfigured } from './supabase'
import { getUpcomingLeagueMatches, getRecentFinishedMatches } from './footballData'
import type { Match } from './footballData'

export type PredictionCategory = 'match' | 'player' | 'season' | 'topic'
export type ResolutionMode = 'automatic' | 'manual'
export type PredictionStoredStatus = 'open' | 'resolved' | 'voided'
export type PredictionDisplayStatus = 'scheduled' | 'open' | 'locked' | 'awaiting_resolution' | 'resolved' | 'voided'

export interface PredictionOption {
  id: number
  label: string
  sortOrder: number
}

export interface PredictionRow {
  id: number
  category: PredictionCategory
  templateKey: string | null
  title: string
  description: string | null
  resolutionCriteria: string
  resolutionMode: ResolutionMode
  competitionCode: string | null
  relatedMatchId: number | null
  // Added for the standalone (non-match) prediction generation engine —
  // null on every match-tied row.
  relatedTeamId: number | null
  relatedPlayerId: number | null
  season: number | null
  featured: boolean
  opensAt: string
  closesAt: string
  status: PredictionStoredStatus
  resolvedOptionId: number | null
  resolvedAt: string | null
  createdAt: string
  options: PredictionOption[]
}

export function getDisplayStatus(p: Pick<PredictionRow, 'status' | 'opensAt' | 'closesAt'>, now = new Date()): PredictionDisplayStatus {
  if (p.status === 'resolved' || p.status === 'voided') return p.status
  const nowMs = now.getTime()
  if (nowMs < new Date(p.opensAt).getTime()) return 'scheduled'
  if (nowMs < new Date(p.closesAt).getTime()) return 'open'
  // Closed but not yet resolved — the underlying event may still be in
  // progress (a live match) or simply hasn't been checked yet.
  return 'awaiting_resolution'
}

export function isOpenForVoting(p: Pick<PredictionRow, 'status' | 'opensAt' | 'closesAt'>, now = new Date()): boolean {
  return getDisplayStatus(p, now) === 'open'
}

// ---- Match-tied templates ----------------------------------------------

interface MatchTemplate {
  key: string
  category: 'match'
  title: (home: string, away: string) => string
  options: (home: string, away: string) => string[]
  // Returns the index into options() that won, or null if undecidable
  // (e.g. the match was voided/cancelled before kickoff).
  resolve: (m: Match) => number | null
}

function totalGoals(m: Match): number | null {
  const h = m.score.fullTime.home
  const a = m.score.fullTime.away
  if (h === null || a === null) return null
  return h + a
}

const MATCH_TEMPLATES: MatchTemplate[] = [
  {
    key: 'match_winner',
    category: 'match',
    title: (home, away) => `${home} vs ${away} — who wins?`,
    options: (home, away) => [home, 'Draw', away],
    resolve: (m) => {
      const h = m.score.fullTime.home
      const a = m.score.fullTime.away
      if (h === null || a === null) return null
      if (h > a) return 0
      if (h < a) return 2
      return 1
    },
  },
  {
    key: 'over_1_5',
    category: 'match',
    title: () => 'Will there be over 1.5 goals?',
    options: () => ['Yes', 'No'],
    resolve: (m) => {
      const total = totalGoals(m)
      return total === null ? null : total > 1.5 ? 0 : 1
    },
  },
  {
    key: 'over_2_5',
    category: 'match',
    title: () => 'Will there be over 2.5 goals?',
    options: () => ['Yes', 'No'],
    resolve: (m) => {
      const total = totalGoals(m)
      return total === null ? null : total > 2.5 ? 0 : 1
    },
  },
  {
    key: 'over_3_5',
    category: 'match',
    title: () => 'Will there be over 3.5 goals?',
    options: () => ['Yes', 'No'],
    resolve: (m) => {
      const total = totalGoals(m)
      return total === null ? null : total > 3.5 ? 0 : 1
    },
  },
  {
    key: 'btts',
    category: 'match',
    title: () => 'Will both teams score?',
    options: () => ['Yes', 'No'],
    resolve: (m) => {
      const h = m.score.fullTime.home
      const a = m.score.fullTime.away
      if (h === null || a === null) return null
      return h > 0 && a > 0 ? 0 : 1
    },
  },
  {
    key: 'first_half_goal',
    category: 'match',
    title: () => 'Will there be a first-half goal?',
    options: () => ['Yes', 'No'],
    resolve: (m) => {
      const ht = m.score.halfTime
      if (!ht || ht.home === null || ht.away === null) return null
      return ht.home + ht.away > 0 ? 0 : 1
    },
  },
  // Match-scoped, not a season tally — resolvable from this fixture's own
  // final score with zero schema changes, same as btts/over_X_5 above.
  {
    key: 'clean_sheet_home',
    category: 'match',
    title: (home) => `Will ${home} keep a clean sheet?`,
    options: () => ['Yes', 'No'],
    resolve: (m) => {
      const a = m.score.fullTime.away
      if (a === null) return null
      return a === 0 ? 0 : 1
    },
  },
  {
    key: 'clean_sheet_away',
    category: 'match',
    title: (_home, away) => `Will ${away} keep a clean sheet?`,
    options: () => ['Yes', 'No'],
    resolve: (m) => {
      const h = m.score.fullTime.home
      if (h === null) return null
      return h === 0 ? 0 : 1
    },
  },
]

// Terminal-but-undecided match statuses: the fixture won't produce a score,
// so any prediction tied to it is voided rather than resolved.
const VOID_MATCH_STATUSES = new Set(['POSTPONED', 'CANCELLED', 'SUSPENDED'])

// Idempotent: only inserts templates that don't already exist for this
// match (checked by (related_match_id, template_key) before insert — see
// the unique index in supabase/schema.sql). Safe to call on every page
// render that touches an upcoming match.
export async function ensurePredictionsForMatch(match: Match, competitionCode: string | null): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()

  const { data: existing, error: existingError } = await supabase
    .from('predictions')
    .select('template_key')
    .eq('related_match_id', match.id)
  if (existingError) console.error(`ensurePredictionsForMatch: lookup failed for match ${match.id}:`, existingError)
  const existingKeys = new Set((existing ?? []).map((r) => r.template_key))

  const missing = MATCH_TEMPLATES.filter((t) => !existingKeys.has(t.key))
  if (missing.length === 0) return

  // Templates for the same match are independent rows — generate them in
  // parallel instead of one-at-a-time. This path runs on the first page
  // view of a brand-new match, so cutting it from N sequential round trips
  // to 1 matters for how responsive that first load feels.
  await Promise.all(
    missing.map(async (template) => {
      const home = match.homeTeam.name
      const away = match.awayTeam.name
      const options = template.options(home, away)

      const { data: inserted, error } = await supabase
        .from('predictions')
        .insert({
          category: template.category,
          template_key: template.key,
          title: template.title(home, away),
          resolution_criteria:
            template.key === 'match_winner'
              ? `Resolved from the official full-time result of ${home} vs ${away}.`
              : `Resolved from the official result of ${home} vs ${away}.`,
          resolution_mode: 'automatic',
          competition_code: competitionCode,
          related_match_id: match.id,
          opens_at: new Date().toISOString(),
          closes_at: match.utcDate, // locks at kickoff
          status: 'open',
        })
        .select('id')
        .single()

      if (error || !inserted) {
        // Silently skipping this template is the right call for a page
        // render (best-effort, idempotent — the next render just retries),
        // but a swallowed insert error here previously left "why are there
        // no predictions for this match" undiagnosable from the outside.
        if (error) console.error(`ensurePredictionsForMatch: insert failed for template "${template.key}":`, error)
        return
      }

      await supabase.from('prediction_options').insert(
        options.map((label, i) => ({ prediction_id: inserted.id, label, sort_order: i }))
      )
    })
  )
}

// Called wherever a match might be newly FINISHED/POSTPONED/CANCELLED/
// SUSPENDED (match page render, prediction page render, the daily cron) —
// resolves or voids any of that match's predictions still awaiting a
// result. No-ops instantly if there's nothing left open (status != 'open'
// is excluded from the query), so calling this repeatedly is free.
export async function resolveMatchPredictions(match: Match): Promise<void> {
  if (!dbConfigured()) return
  if (match.status !== 'FINISHED' && !VOID_MATCH_STATUSES.has(match.status)) return

  const supabase = getSupabase()
  const { data: openPredictions } = await supabase
    .from('predictions')
    .select('id, template_key, options:prediction_options!prediction_options_prediction_id_fkey(id, sort_order)')
    .eq('related_match_id', match.id)
    .eq('status', 'open')

  if (!openPredictions || openPredictions.length === 0) return

  // Each prediction row resolves independently — run the updates in
  // parallel instead of one at a time. This runs on every Discover/match
  // render that touches a just-finished match, so its latency is on the
  // critical path of an ordinary page view, not just a one-off job.
  await Promise.all(
    (openPredictions as unknown as { id: number; template_key: string; options: { id: number; sort_order: number }[] }[]).map(
      async (row) => {
        if (VOID_MATCH_STATUSES.has(match.status)) {
          await supabase.from('predictions').update({ status: 'voided' }).eq('id', row.id)
          return
        }

        const template = MATCH_TEMPLATES.find((t) => t.key === row.template_key)
        if (!template) return
        const winningIndex = template.resolve(match)
        if (winningIndex === null) return // shouldn't happen once FINISHED, but never guess

        const winningOption = row.options.find((o) => o.sort_order === winningIndex)
        if (!winningOption) return

        await supabase
          .from('predictions')
          .update({ status: 'resolved', resolved_option_id: winningOption.id, resolved_at: new Date().toISOString() })
          .eq('id', row.id)
      }
    )
  )
}

// Bulk, idempotent versions of the two functions above — called from the
// Discover homepage render (so cards exist without waiting for a match-page
// visit first) and from the existing daily sync cron as a backstop. Matches
// are independent of each other, so these fan out with Promise.all instead
// of awaiting one match at a time — on Discover this runs on every request
// (not just the first), so a sequential loop here is latency every visitor
// pays, not a one-time cost.
export async function ensureUpcomingPredictions(competitionCode: string, days = 7): Promise<void> {
  const { rows } = await getUpcomingLeagueMatches(competitionCode, days)
  await Promise.all(rows.map((match) => ensurePredictionsForMatch(match, competitionCode)))
}

export async function resolveRecentMatchPredictions(competitionCode: string, days = 3): Promise<void> {
  const { rows } = await getRecentFinishedMatches(competitionCode, days)
  await Promise.all(rows.map((match) => resolveMatchPredictions(match)))
}

// ---- Reads ---------------------------------------------------------------

export async function getPredictionsForMatch(matchId: number): Promise<PredictionRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase
    .from('predictions')
    .select('*, options:prediction_options!prediction_options_prediction_id_fkey(id, label, sort_order)')
    .eq('related_match_id', matchId)
    .order('id', { ascending: true })
  return (data ?? []).map(mapPredictionRow)
}

// One query for every match's predictions instead of one query per match —
// used by the Discover homepage, which shows predictions for 10+ matches
// at once and would otherwise pay 10+ sequential-feeling round trips.
export async function getPredictionsForMatches(matchIds: number[]): Promise<Map<number, PredictionRow[]>> {
  const byMatch = new Map<number, PredictionRow[]>()
  if (!dbConfigured() || matchIds.length === 0) return byMatch
  const supabase = getSupabase()
  const { data } = await supabase
    .from('predictions')
    .select('*, options:prediction_options!prediction_options_prediction_id_fkey(id, label, sort_order)')
    .in('related_match_id', matchIds)
    .order('id', { ascending: true })
  for (const raw of (data ?? []) as RawPredictionRow[]) {
    const row = mapPredictionRow(raw)
    if (row.relatedMatchId === null) continue
    const existing = byMatch.get(row.relatedMatchId)
    if (existing) existing.push(row)
    else byMatch.set(row.relatedMatchId, [row])
  }
  return byMatch
}

export async function getPrediction(id: number): Promise<PredictionRow | null> {
  if (!dbConfigured()) return null
  const supabase = getSupabase()
  const { data } = await supabase
    .from('predictions')
    .select('*, options:prediction_options!prediction_options_prediction_id_fkey(id, label, sort_order)')
    .eq('id', id)
    .maybeSingle()
  return data ? mapPredictionRow(data) : null
}

interface RawPredictionRow {
  id: number
  category: PredictionCategory
  template_key: string | null
  title: string
  description: string | null
  resolution_criteria: string
  resolution_mode: ResolutionMode
  competition_code: string | null
  related_match_id: number | null
  related_team_id: number | null
  related_player_id: number | null
  season: number | null
  featured: boolean
  opens_at: string
  closes_at: string
  status: PredictionStoredStatus
  resolved_option_id: number | null
  resolved_at: string | null
  created_at: string
  options: PredictionOption[]
}

function mapPredictionRow(row: RawPredictionRow): PredictionRow {
  return {
    id: row.id,
    category: row.category,
    templateKey: row.template_key,
    title: row.title,
    description: row.description,
    resolutionCriteria: row.resolution_criteria,
    resolutionMode: row.resolution_mode,
    competitionCode: row.competition_code,
    relatedMatchId: row.related_match_id,
    relatedTeamId: row.related_team_id ?? null,
    relatedPlayerId: row.related_player_id ?? null,
    season: row.season ?? null,
    featured: row.featured ?? false,
    opensAt: row.opens_at,
    closesAt: row.closes_at,
    status: row.status,
    resolvedOptionId: row.resolved_option_id,
    resolvedAt: row.resolved_at,
    createdAt: row.created_at,
    options: (row.options ?? []).slice().sort((a: PredictionOption, b: PredictionOption) => a.sortOrder - b.sortOrder),
  }
}

// Standalone (non-match) predictions — the season/player/topic questions
// the generation engine produces, for Discover's "Popular Football
// Debates" section and the admin dashboard's prediction list.
export async function getOpenStandalonePredictions(limit = 30): Promise<PredictionRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase
    .from('predictions')
    .select('*, options:prediction_options!prediction_options_prediction_id_fkey(id, label, sort_order)')
    .is('related_match_id', null)
    .eq('status', 'open')
    .order('id', { ascending: false })
    .limit(limit)
  return (data ?? []).map(mapPredictionRow)
}

export interface PredictionTally {
  optionId: number
  votes: number
}

export interface PredictionParticipation {
  tallies: PredictionTally[]
  totalVotes: number
}

// Participation counts only — never raw per-user rows, so this is safe to
// expose to guests.
export async function getPredictionParticipation(predictionId: number): Promise<PredictionParticipation> {
  if (!dbConfigured()) return { tallies: [], totalVotes: 0 }
  const supabase = getSupabase()
  const { data } = await supabase.from('prediction_votes').select('option_id').eq('prediction_id', predictionId)
  const counts = new Map<number, number>()
  for (const row of data ?? []) counts.set(row.option_id, (counts.get(row.option_id) ?? 0) + 1)
  const tallies = Array.from(counts.entries()).map(([optionId, votes]) => ({ optionId, votes }))
  return { tallies, totalVotes: data?.length ?? 0 }
}

export async function getUserVote(predictionId: number, userId: string): Promise<number | null> {
  if (!dbConfigured()) return null
  const supabase = getSupabase()
  const { data } = await supabase
    .from('prediction_votes')
    .select('option_id')
    .eq('prediction_id', predictionId)
    .eq('user_id', userId)
    .maybeSingle()
  return data?.option_id ?? null
}

// Batched versions of the two reads above — one query for every card on a
// page instead of one query per card. Discover renders ~10+ prediction
// cards per request; fetching their tallies/votes one at a time was most
// of why that page felt slow.
export async function getPredictionParticipationBatch(predictionIds: number[]): Promise<Map<number, PredictionParticipation>> {
  const byPrediction = new Map<number, PredictionParticipation>()
  if (!dbConfigured() || predictionIds.length === 0) return byPrediction
  const supabase = getSupabase()
  const { data } = await supabase.from('prediction_votes').select('prediction_id, option_id').in('prediction_id', predictionIds)
  const counts = new Map<number, Map<number, number>>()
  const totals = new Map<number, number>()
  for (const row of data ?? []) {
    totals.set(row.prediction_id, (totals.get(row.prediction_id) ?? 0) + 1)
    const perOption = counts.get(row.prediction_id) ?? new Map<number, number>()
    perOption.set(row.option_id, (perOption.get(row.option_id) ?? 0) + 1)
    counts.set(row.prediction_id, perOption)
  }
  for (const predictionId of predictionIds) {
    const perOption = counts.get(predictionId)
    const tallies = perOption ? Array.from(perOption.entries()).map(([optionId, votes]) => ({ optionId, votes })) : []
    byPrediction.set(predictionId, { tallies, totalVotes: totals.get(predictionId) ?? 0 })
  }
  return byPrediction
}

export async function getUserVotesBatch(predictionIds: number[], userId: string): Promise<Map<number, number>> {
  const byPrediction = new Map<number, number>()
  if (!dbConfigured() || predictionIds.length === 0) return byPrediction
  const supabase = getSupabase()
  const { data } = await supabase
    .from('prediction_votes')
    .select('prediction_id, option_id')
    .in('prediction_id', predictionIds)
    .eq('user_id', userId)
  for (const row of data ?? []) byPrediction.set(row.prediction_id, row.option_id)
  return byPrediction
}

export interface MyVoteRow {
  predictionId: number
  title: string
  status: PredictionStoredStatus
  displayStatus: PredictionDisplayStatus
  closesAt: string
  yourOptionLabel: string
  correct: boolean | null // null until resolved
}

// "My Predictions" — this viewer's own vote history, open and resolved
// alike (unlike the public forecasting record on a profile page, which
// only ever shows resolved outcomes).
export async function getMyVotes(userId: string, limit = 50): Promise<MyVoteRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase
    .from('prediction_votes')
    .select(
      'option_id, prediction_options(label), predictions(id, title, status, opens_at, closes_at, resolved_option_id)'
    )
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(limit)

  type Row = {
    option_id: number
    prediction_options: { label: string } | null
    predictions: {
      id: number
      title: string
      status: PredictionStoredStatus
      opens_at: string
      closes_at: string
      resolved_option_id: number | null
    }
  }
  return ((data ?? []) as unknown as Row[]).map((r) => ({
    predictionId: r.predictions.id,
    title: r.predictions.title,
    status: r.predictions.status,
    displayStatus: getDisplayStatus({ status: r.predictions.status, opensAt: r.predictions.opens_at, closesAt: r.predictions.closes_at }),
    closesAt: r.predictions.closes_at,
    yourOptionLabel: r.prediction_options?.label ?? '—',
    correct: r.predictions.status === 'resolved' ? r.option_id === r.predictions.resolved_option_id : null,
  }))
}

// ---- Writes ---------------------------------------------------------------

export type CastVoteResult =
  | { ok: true }
  | { ok: false; reason: 'not_authenticated' | 'not_found' | 'closed' | 'invalid_option' }

// Server-side only. Never trust a client-sent "is this still open" flag —
// re-checks closes_at/status against the real row every time.
export async function castVote(predictionId: number, optionId: number, userId: string): Promise<CastVoteResult> {
  if (!dbConfigured()) return { ok: false, reason: 'not_found' }
  const supabase = getSupabase()

  // These two checks are independent — run them concurrently instead of
  // sequentially, so this round trip costs one network hop's latency
  // instead of two.
  const [{ data: prediction }, { data: option }] = await Promise.all([
    supabase.from('predictions').select('id, status, opens_at, closes_at').eq('id', predictionId).maybeSingle(),
    supabase.from('prediction_options').select('id').eq('id', optionId).eq('prediction_id', predictionId).maybeSingle(),
  ])
  if (!prediction) return { ok: false, reason: 'not_found' }
  if (!isOpenForVoting({ status: prediction.status, opensAt: prediction.opens_at, closesAt: prediction.closes_at })) {
    return { ok: false, reason: 'closed' }
  }
  if (!option) return { ok: false, reason: 'invalid_option' }

  await supabase
    .from('prediction_votes')
    .upsert(
      { prediction_id: predictionId, option_id: optionId, user_id: userId, updated_at: new Date().toISOString() },
      { onConflict: 'prediction_id,user_id' }
    )

  return { ok: true }
}
