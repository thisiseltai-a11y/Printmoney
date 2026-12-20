// Read-only queries for the private /admin/analytics dashboard. Every
// function here is additive and read-only — nothing here writes to
// analytics_events (see app/api/track/route.ts and app/(auth)/actions.ts
// for the only two writers) or touches the football-data sync tables.
//
// Definitions used consistently across this file:
// - "Visitor" = one distinct `visitor_id` cookie value (see middleware.ts).
// - "Session" = a run of a visitor's page views with no gap over 30
//   minutes between them (supabase/schema.sql's sessionize_analytics()).
// - "Active now" = a page view in the last 5 minutes.
// - "Returning user" (in a range) = a registered user active in that range
//   whose account was created before the range started.
// - D1/D7/D30 retention = of users who signed up in range *and* have had
//   that many full days to come back, the % with any tracked activity
//   (page view, vote, or chat message) on exactly that calendar day
//   after signup (supabase/schema.sql's retention_cohort()).
// - Registration conversion rate = new registrations in range ÷ unique
//   visitors in range. Registrations are counted from real `user_profiles`
//   rows (written only once Supabase Auth has actually created the
//   account — see app/(auth)/actions.ts's insertUserProfile), never from
//   a signup-page pageview or a `?new_signup=1` redirect param.
// - First-prediction completion rate = of users who registered in range,
//   the % who have cast at least one vote, ever.
//
// "Admin account" vs. "internal traffic": an admin's own account
// (lib/admin.ts's isAdminEmail) is ALWAYS excluded from every
// customer-facing metric below, with no toggle — there's no legitimate
// reason to ever count the team's own logged-in usage as a customer.
// "Internal traffic" (the byt_internal cookie, settable while logged out
// too — see app/admin/actions.ts's setInternalTrafficCookie) is a second,
// *optional* exclusion for QA/testing from a non-admin account or from a
// guest browser — the dashboard's own include/exclude-internal-traffic
// toggle controls it. Both are tracked on analytics_events as nullable
// is_admin/is_internal columns; NULL means "recorded before this
// distinction existed" and is always treated as "not admin, not
// internal" so historical totals aren't retroactively changed — see the
// disclosure note in app/admin/analytics/page.tsx.
import { getSupabase, dbConfigured } from './supabase'
import { isAdminEmail } from './admin'

type Supabase = ReturnType<typeof getSupabase>

export type RangeKey = 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'all' | 'custom'

export interface DateRange {
  from: Date
  to: Date
}

const DAY_MS = 86_400_000
const EPOCH = new Date(0)

export function resolveRange(range: string | undefined, fromParam?: string, toParam?: string): DateRange {
  const to = new Date()

  if (range === 'custom') {
    const from = fromParam ? new Date(fromParam) : null
    const customTo = toParam ? new Date(toParam) : to
    if (from && !Number.isNaN(from.getTime()) && !Number.isNaN(customTo.getTime())) {
      return { from, to: customTo }
    }
  }

  if (range === 'today') {
    const from = new Date(to)
    from.setUTCHours(0, 0, 0, 0)
    return { from, to }
  }

  if (range === 'yesterday') {
    const todayStart = new Date(to)
    todayStart.setUTCHours(0, 0, 0, 0)
    const from = new Date(todayStart.getTime() - DAY_MS)
    return { from, to: todayStart }
  }

  if (range === 'all') return { from: EPOCH, to }

  const days = range === '7d' ? 7 : range === '90d' ? 90 : 30
  return { from: new Date(to.getTime() - days * DAY_MS), to }
}

function iso(range: DateRange): { from: string; to: string } {
  return { from: range.from.toISOString(), to: range.to.toISOString() }
}

// Called once per page load (app/admin/analytics/page.tsx) and threaded
// into every function below as a parameter, rather than re-querying the
// Auth Admin API once per metric.
export async function getAdminUserIds(supabase: Supabase): Promise<string[]> {
  if (!dbConfigured()) return []
  try {
    const { data } = await supabase.auth.admin.listUsers({ perPage: 1000 })
    return (data?.users ?? []).filter((u) => isAdminEmail(u.email)).map((u) => u.id)
  } catch {
    return []
  }
}

// Shared by getOverviewMetrics (the rate) and getConversionFunnel (the raw
// step count) so both read the same underlying query once. Excludes admin
// accounts — a `user_profiles` row for the team's own test sign-up should
// never count as a "new registration."
async function getNewUserIds(supabase: Supabase, from: string, to: string, adminUserIds: string[]): Promise<string[]> {
  const { data } = await supabase.from('user_profiles').select('user_id').gte('created_at', from).lt('created_at', to)
  const adminSet = new Set(adminUserIds)
  return (data ?? []).map((r) => r.user_id as string).filter((id) => !adminSet.has(id))
}

async function countDistinctVotersAmong(supabase: Supabase, userIds: string[]): Promise<number> {
  if (userIds.length === 0) return 0
  const { data } = await supabase.from('prediction_votes').select('user_id').in('user_id', userIds)
  return new Set((data ?? []).map((r) => r.user_id as string)).size
}

async function getReturningUserCount(
  supabase: Supabase,
  from: string,
  to: string,
  newUserIds: string[],
  adminUserIds: string[],
  includeInternal: boolean
): Promise<number> {
  let eventsQuery = supabase
    .from('analytics_events')
    .select('user_id')
    .not('user_id', 'is', null)
    .gte('created_at', from)
    .lt('created_at', to)
    .or('is_admin.is.null,is_admin.eq.false')
  if (!includeInternal) eventsQuery = eventsQuery.or('is_internal.is.null,is_internal.eq.false')

  const [events, votes, chats] = await Promise.all([
    eventsQuery,
    supabase.from('prediction_votes').select('user_id').gte('created_at', from).lt('created_at', to),
    supabase.from('chat_messages').select('user_id').gte('created_at', from).lt('created_at', to),
  ])
  const adminSet = new Set(adminUserIds)
  const active = new Set<string>()
  ;(events.data ?? []).forEach((r) => {
    const id = r.user_id as string
    if (!adminSet.has(id)) active.add(id)
  })
  ;(votes.data ?? []).forEach((r) => {
    const id = r.user_id as string
    if (!adminSet.has(id)) active.add(id)
  })
  ;(chats.data ?? []).forEach((r) => {
    const id = r.user_id as string
    if (!adminSet.has(id)) active.add(id)
  })
  const newIds = new Set(newUserIds)
  let returning = 0
  active.forEach((id) => {
    if (!newIds.has(id)) returning++
  })
  return returning
}

export interface RetentionStat {
  cohortSize: number
  retainedPct: number | null
}

function toRetentionStat(rows: { cohort_size: number; retained: number }[] | null): RetentionStat {
  const row = rows?.[0]
  const cohortSize = row?.cohort_size ?? 0
  return { cohortSize, retainedPct: cohortSize > 0 ? (row?.retained ?? 0) / cohortSize : null }
}

export interface OverviewMetrics {
  uniqueVisitors: number
  totalPageviews: number
  totalSessions: number
  activeNow: number
  totalRegisteredUsers: number
  newRegistrations: number
  returningUsers: number
  totalPredictions: number
  registrationConversionRate: number | null
  firstPredictionCompletionRate: number | null
  firstPredictionVoters: number
  avgEngagedSecondsPerSession: number | null
  retention: { d1: RetentionStat; d7: RetentionStat; d30: RetentionStat }
}

const EMPTY_OVERVIEW: OverviewMetrics = {
  uniqueVisitors: 0,
  totalPageviews: 0,
  totalSessions: 0,
  activeNow: 0,
  totalRegisteredUsers: 0,
  newRegistrations: 0,
  returningUsers: 0,
  totalPredictions: 0,
  registrationConversionRate: null,
  firstPredictionCompletionRate: null,
  firstPredictionVoters: 0,
  avgEngagedSecondsPerSession: null,
  retention: {
    d1: { cohortSize: 0, retainedPct: null },
    d7: { cohortSize: 0, retainedPct: null },
    d30: { cohortSize: 0, retainedPct: null },
  },
}

export async function getOverviewMetrics(range: DateRange, adminUserIds: string[], includeInternal: boolean): Promise<OverviewMetrics> {
  if (!dbConfigured()) return EMPTY_OVERVIEW
  const supabase = getSupabase()
  const { from, to } = iso(range)
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString()

  let activeNowQuery = supabase.from('analytics_events').select('visitor_id').gte('created_at', fiveMinAgo).or('is_admin.is.null,is_admin.eq.false')
  if (!includeInternal) activeNowQuery = activeNowQuery.or('is_internal.is.null,is_internal.eq.false')

  const [
    uniqueVisitorsResult,
    pageviewsResult,
    activeRows,
    allProfileIds,
    sessionEngagementResult,
    d1,
    d7,
    d30,
    newUserIds,
  ] = await Promise.all([
    supabase.rpc('analytics_unique_visitors', { p_from: from, p_to: to, p_include_internal: includeInternal }),
    supabase.rpc('analytics_pageview_count', { p_from: from, p_to: to, p_include_internal: includeInternal }),
    activeNowQuery,
    supabase.from('user_profiles').select('user_id'),
    supabase.rpc('session_engagement', { p_from: from, p_to: to, p_include_internal: includeInternal }),
    supabase.rpc('retention_cohort', { p_from: from, p_to: to, p_day_offset: 1, p_exclude_user_ids: adminUserIds, p_include_internal: includeInternal }),
    supabase.rpc('retention_cohort', { p_from: from, p_to: to, p_day_offset: 7, p_exclude_user_ids: adminUserIds, p_include_internal: includeInternal }),
    supabase.rpc('retention_cohort', { p_from: from, p_to: to, p_day_offset: 30, p_exclude_user_ids: adminUserIds, p_include_internal: includeInternal }),
    getNewUserIds(supabase, from, to, adminUserIds),
  ])

  const adminSet = new Set(adminUserIds)
  const uniqueVisitors = (uniqueVisitorsResult.data as number | null) ?? 0
  const activeNow = new Set((activeRows.data ?? []).map((r) => r.visitor_id as string)).size
  const totalRegisteredUsers = (allProfileIds.data ?? []).filter((r) => !adminSet.has(r.user_id as string)).length
  const newRegistrations = newUserIds.length

  const [returningUsers, firstPredictionVoters, votesInRange] = await Promise.all([
    getReturningUserCount(supabase, from, to, newUserIds, adminUserIds, includeInternal),
    countDistinctVotersAmong(supabase, newUserIds),
    supabase.from('prediction_votes').select('user_id').gte('created_at', from).lt('created_at', to),
  ])
  const totalPredictions = (votesInRange.data ?? []).filter((r) => !adminSet.has(r.user_id as string)).length

  const sessionRows = (sessionEngagementResult.data ?? []) as { visitor_id: string; engaged_seconds: number }[]
  const avgEngagedSecondsPerSession = sessionRows.length
    ? sessionRows.reduce((sum, s) => sum + (s.engaged_seconds ?? 0), 0) / sessionRows.length
    : null

  return {
    uniqueVisitors,
    totalPageviews: (pageviewsResult.data as number | null) ?? 0,
    totalSessions: sessionRows.length,
    activeNow,
    totalRegisteredUsers,
    newRegistrations,
    returningUsers,
    totalPredictions,
    registrationConversionRate: uniqueVisitors > 0 ? newRegistrations / uniqueVisitors : null,
    firstPredictionCompletionRate: newRegistrations > 0 ? firstPredictionVoters / newRegistrations : null,
    firstPredictionVoters,
    avgEngagedSecondsPerSession,
    retention: {
      d1: toRetentionStat(d1.data as { cohort_size: number; retained: number }[] | null),
      d7: toRetentionStat(d7.data as { cohort_size: number; retained: number }[] | null),
      d30: toRetentionStat(d30.data as { cohort_size: number; retained: number }[] | null),
    },
  }
}

export interface DailyPoint {
  day: string
  visitors: number
  pageviews: number
}

export async function getDailyVisitorSeries(range: DateRange, includeInternal: boolean): Promise<DailyPoint[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { from, to } = iso(range)
  const { data } = await supabase.rpc('daily_visitor_counts', { p_from: from, p_to: to, p_include_internal: includeInternal })
  return (data ?? []) as DailyPoint[]
}

// The daily series is the only query — weekly/monthly are the same rows
// re-bucketed here, not a second round trip.
function bucketSeries(daily: DailyPoint[], groupKey: (day: Date) => string): DailyPoint[] {
  const buckets = new Map<string, DailyPoint>()
  for (const point of daily) {
    const key = groupKey(new Date(point.day))
    const existing = buckets.get(key)
    if (existing) {
      existing.visitors += point.visitors
      existing.pageviews += point.pageviews
    } else {
      buckets.set(key, { day: key, visitors: point.visitors, pageviews: point.pageviews })
    }
  }
  return Array.from(buckets.values())
}

export function bucketWeekly(daily: DailyPoint[]): DailyPoint[] {
  return bucketSeries(daily, (day) => {
    const weekStart = new Date(day)
    weekStart.setUTCDate(day.getUTCDate() - day.getUTCDay())
    return weekStart.toISOString().slice(0, 10)
  })
}

export function bucketMonthly(daily: DailyPoint[]): DailyPoint[] {
  return bucketSeries(daily, (day) => `${day.getUTCFullYear()}-${String(day.getUTCMonth() + 1).padStart(2, '0')}`)
}

export type BreakdownDimension = 'referrer' | 'utm_source' | 'utm_campaign' | 'device' | 'country' | 'path'

export interface BreakdownRow {
  value: string
  count: number
}

export async function getBreakdown(range: DateRange, dimension: BreakdownDimension, includeInternal: boolean): Promise<BreakdownRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { from, to } = iso(range)
  const { data } = await supabase.rpc('analytics_breakdown', { p_from: from, p_to: to, p_dimension: dimension, p_include_internal: includeInternal })
  return (data ?? []) as BreakdownRow[]
}

export interface FunnelStep {
  label: string
  count: number
}

export async function getConversionFunnel(range: DateRange, adminUserIds: string[], includeInternal: boolean): Promise<FunnelStep[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { from, to } = iso(range)

  const [visit, viewed, selected, started, newUserIds] = await Promise.all([
    supabase.rpc('analytics_unique_visitors', { p_from: from, p_to: to, p_include_internal: includeInternal }),
    supabase.rpc('analytics_path_visitors', { p_from: from, p_to: to, p_path_prefixes: ['/matches/', '/predictions/'], p_include_internal: includeInternal }),
    supabase.rpc('analytics_event_type_visitors', { p_from: from, p_to: to, p_event_type: 'prediction_selected', p_include_internal: includeInternal }),
    supabase.rpc('analytics_path_visitors', { p_from: from, p_to: to, p_path_prefixes: ['/signup'], p_include_internal: includeInternal }),
    getNewUserIds(supabase, from, to, adminUserIds),
  ])

  const [firstPredictionVoters, returningUsers] = await Promise.all([
    countDistinctVotersAmong(supabase, newUserIds),
    getReturningUserCount(supabase, from, to, newUserIds, adminUserIds, includeInternal),
  ])

  return [
    { label: 'Website visit', count: (visit.data as number | null) ?? 0 },
    { label: 'Prediction viewed', count: (viewed.data as number | null) ?? 0 },
    { label: 'Prediction selected', count: (selected.data as number | null) ?? 0 },
    { label: 'Registration started', count: (started.data as number | null) ?? 0 },
    { label: 'Registration completed', count: newUserIds.length },
    { label: 'First prediction submitted', count: firstPredictionVoters },
    { label: 'Returning user', count: returningUsers },
  ]
}

export interface EngagementMetrics {
  mostPopularMatches: { matchId: number | null; title: string; votes: number }[]
  mostPopularCategories: { category: string; votes: number }[]
  predictionsPerUser: number | null
  communityParticipants: number
  chatMessageCount: number
  groupsCreated: number
  leaderboardViews: number
}

const EMPTY_ENGAGEMENT: EngagementMetrics = {
  mostPopularMatches: [],
  mostPopularCategories: [],
  predictionsPerUser: null,
  communityParticipants: 0,
  chatMessageCount: 0,
  groupsCreated: 0,
  leaderboardViews: 0,
}

export async function getEngagementMetrics(range: DateRange, adminUserIds: string[], includeInternal: boolean): Promise<EngagementMetrics> {
  if (!dbConfigured()) return EMPTY_ENGAGEMENT
  const supabase = getSupabase()
  const { from, to } = iso(range)
  const adminSet = new Set(adminUserIds)

  const [votesWithPrediction, chatRows, groupsRows, leaderboardViewsResult] = await Promise.all([
    supabase
      .from('prediction_votes')
      .select('user_id, prediction:predictions(title, category, related_match_id)')
      .gte('created_at', from)
      .lt('created_at', to),
    supabase.from('chat_messages').select('user_id').gte('created_at', from).lt('created_at', to),
    supabase.from('groups').select('id, created_by').gte('created_at', from).lt('created_at', to),
    supabase.rpc('analytics_path_visitors', { p_from: from, p_to: to, p_path_prefixes: ['/leaderboard'], p_include_internal: includeInternal }),
  ])

  const matchVotes = new Map<string, { matchId: number | null; title: string; votes: number }>()
  const categoryVotes = new Map<string, number>()
  const voters = new Set<string>()
  type VoteRow = { user_id: string; prediction: { title: string; category: string; related_match_id: number | null } | null }
  const customerVotes = ((votesWithPrediction.data ?? []) as unknown as VoteRow[]).filter((row) => !adminSet.has(row.user_id))
  customerVotes.forEach((row) => {
    voters.add(row.user_id)
    const prediction = row.prediction
    if (!prediction) return
    categoryVotes.set(prediction.category, (categoryVotes.get(prediction.category) ?? 0) + 1)
    if (prediction.category === 'match') {
      const key = String(prediction.related_match_id ?? prediction.title)
      const existing = matchVotes.get(key)
      if (existing) existing.votes++
      else matchVotes.set(key, { matchId: prediction.related_match_id, title: prediction.title, votes: 1 })
    }
  })

  const customerChatRows = (chatRows.data ?? []).filter((r) => !adminSet.has(r.user_id as string))
  const customerGroups = (groupsRows.data ?? []).filter((r) => !adminSet.has((r.created_by as string | null) ?? ''))

  return {
    mostPopularMatches: Array.from(matchVotes.values())
      .sort((a, b) => b.votes - a.votes)
      .slice(0, 10),
    mostPopularCategories: Array.from(categoryVotes.entries())
      .map(([category, votes]) => ({ category, votes }))
      .sort((a, b) => b.votes - a.votes),
    predictionsPerUser: voters.size > 0 ? customerVotes.length / voters.size : null,
    communityParticipants: new Set(customerChatRows.map((r) => r.user_id as string)).size,
    chatMessageCount: customerChatRows.length,
    groupsCreated: customerGroups.length,
    leaderboardViews: (leaderboardViewsResult.data as number | null) ?? 0,
  }
}

export interface RegisteredUserRow {
  userId: string
  username: string
  registeredAt: string
  lastActiveAt: string | null
  totalPredictions: number
  accuracyPct: number | null
  sessions: number
  acquisitionSource: string | null
}

// Deliberately NOT range-filtered by registeredAt — this is a roster of
// recent users for the admin to inspect individually, not a range metric,
// so picking a narrow date range elsewhere on the page shouldn't empty it
// out. Capped at `limit` most-recently-registered users to keep every
// query here bounded regardless of how many accounts exist. Excludes the
// team's own admin accounts — this is a customer roster, not a staff list.
export async function getRegisteredUserActivity(adminUserIds: string[], limit = 50): Promise<RegisteredUserRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const adminSet = new Set(adminUserIds)

  const { data: rawProfiles } = await supabase
    .from('user_profiles')
    .select('user_id, username, created_at, signup_utm_source')
    .order('created_at', { ascending: false })
    .limit(limit + adminSet.size)
  const profiles = (rawProfiles ?? []).filter((p) => !adminSet.has(p.user_id as string)).slice(0, limit)
  const userIds = profiles.map((p) => p.user_id as string)
  if (userIds.length === 0) return []

  type VoteRow = { user_id: string; prediction_id: number; option_id: number; created_at: string }
  const [votesResult, predictionsLookup, chatLast, eventLast, sessionCounts] = await Promise.all([
    supabase.from('prediction_votes').select('user_id, prediction_id, option_id, created_at').in('user_id', userIds),
    supabase.from('predictions').select('id, status, resolved_option_id'),
    supabase.from('chat_messages').select('user_id, created_at').in('user_id', userIds).order('created_at', { ascending: false }),
    supabase
      .from('analytics_events')
      .select('user_id, created_at')
      .in('user_id', userIds)
      .order('created_at', { ascending: false }),
    supabase.rpc('user_session_counts', { p_user_ids: userIds }),
  ])

  const votesByUser = new Map<string, VoteRow[]>()
  ;((votesResult.data ?? []) as VoteRow[]).forEach((v) => {
    const list = votesByUser.get(v.user_id) ?? []
    list.push(v)
    votesByUser.set(v.user_id, list)
  })
  const predictionById = new Map<number, { status: string; resolved_option_id: number | null }>()
  ;(predictionsLookup.data ?? []).forEach((p) => predictionById.set(p.id as number, p))

  const lastActiveByUser = new Map<string, string>()
  const trackLatest = (userId: string, createdAt: string) => {
    const current = lastActiveByUser.get(userId)
    if (!current || createdAt > current) lastActiveByUser.set(userId, createdAt)
  }
  ;(chatLast.data ?? []).forEach((r) => trackLatest(r.user_id as string, r.created_at as string))
  ;(eventLast.data ?? []).forEach((r) => trackLatest(r.user_id as string, r.created_at as string))
  votesByUser.forEach((rows, userId) => rows.forEach((r) => trackLatest(userId, r.created_at)))

  const sessionsByUser = new Map<string, number>()
  ;((sessionCounts.data ?? []) as { user_id: string; sessions: number }[]).forEach((r) => sessionsByUser.set(r.user_id, r.sessions))

  return profiles.map((p) => {
    const userId = p.user_id as string
    const votes = votesByUser.get(userId) ?? []
    let resolvedCount = 0
    let correctCount = 0
    votes.forEach((v) => {
      const prediction = predictionById.get(v.prediction_id)
      if (!prediction || prediction.status !== 'resolved') return
      resolvedCount++
      if (prediction.resolved_option_id === v.option_id) correctCount++
    })
    return {
      userId,
      username: p.username as string,
      registeredAt: p.created_at as string,
      lastActiveAt: lastActiveByUser.get(userId) ?? null,
      totalPredictions: votes.length,
      accuracyPct: resolvedCount > 0 ? correctCount / resolvedCount : null,
      sessions: sessionsByUser.get(userId) ?? 0,
      acquisitionSource: (p.signup_utm_source as string | null) ?? null,
    }
  })
}
