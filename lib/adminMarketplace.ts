// Admin-side marketplace queries + mutations — the repurposed admin tabs
// (Requests, Businesses, Pricing) and the acquisition funnel. Every write
// here logs through lib/admin.ts's logAdminAction, same as every other
// admin action in this app.
import { getSupabase, dbConfigured } from './supabase'

export interface AdminRequestRow {
  id: number
  categoryId: number
  zip: string
  status: string
  frequency: string
  publishedAt: string
  consumerId: string
}

export async function listAllRequestsForAdmin(limit = 100): Promise<AdminRequestRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase
    .from('cleaning_requests')
    .select('id, category_id, zip, status, frequency, published_at, consumer_id')
    .order('published_at', { ascending: false })
    .limit(limit)
  return (data ?? []).map((r) => ({
    id: r.id,
    categoryId: r.category_id,
    zip: r.zip,
    status: r.status,
    frequency: r.frequency,
    publishedAt: r.published_at,
    consumerId: r.consumer_id,
  }))
}

export async function adminCloseRequest(requestId: number, adminId: string): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  await supabase.from('cleaning_requests').update({ status: 'closed' }).eq('id', requestId)
  const { logAdminAction } = await import('./admin')
  await logAdminAction(adminId, 'close_request', 'cleaning_request', requestId)
}

export async function setBusinessVerification(businessId: number, status: 'unverified' | 'verified', adminId: string): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  await supabase.from('business_profiles').update({ verification_status: status }).eq('id', businessId)
  const { logAdminAction } = await import('./admin')
  await logAdminAction(adminId, status === 'verified' ? 'verify_business' : 'unverify_business', 'business_profile', businessId)
}

export async function updateSubscriptionPlanPricing(
  planId: number,
  patch: { priceCents?: number; monthlyConversationAllowance?: number },
  adminId: string
): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  const update: Record<string, unknown> = {}
  if (patch.priceCents !== undefined) update.price_cents = patch.priceCents
  if (patch.monthlyConversationAllowance !== undefined) update.monthly_conversation_allowance = patch.monthlyConversationAllowance
  await supabase.from('subscription_plans').update(update).eq('id', planId)
  const { logAdminAction } = await import('./admin')
  await logAdminAction(adminId, 'update_plan_pricing', 'subscription_plan', planId, patch)
}

export interface FunnelMetrics {
  visitors: number
  registrations: number
  requestsPublished: number
  businessesRegistered: number
  conversationsStarted: number
  businessInitiatedConversations: number
  customersAcquiredSelfReported: number
  complimentaryGrantsActive: number
  activeRequests: number
  completedRequests: number
  consumerResponseRate: number
  businessProfileCompletionRate: number
  opportunityFeedViews: number
  subscriptionUpgrades: number
  mrrCents: number
}

// "Distinguish confirmed from inferred" — every number here is a direct
// count from a table, not a derived estimate, EXCEPT
// customersAcquiredSelfReported, which is explicitly labeled as
// self-reported (a business clicking "mark this customer acquired" on a
// conversation) rather than an automatically confirmed booking, since
// there is no real-world signal for that in this MVP.
export async function getFunnelMetrics(sinceDays = 30): Promise<FunnelMetrics> {
  const empty: FunnelMetrics = {
    visitors: 0,
    registrations: 0,
    requestsPublished: 0,
    businessesRegistered: 0,
    conversationsStarted: 0,
    businessInitiatedConversations: 0,
    customersAcquiredSelfReported: 0,
    complimentaryGrantsActive: 0,
    activeRequests: 0,
    completedRequests: 0,
    consumerResponseRate: 0,
    businessProfileCompletionRate: 0,
    opportunityFeedViews: 0,
    subscriptionUpgrades: 0,
    mrrCents: 0,
  }
  if (!dbConfigured()) return empty
  const supabase = getSupabase()
  const since = new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000).toISOString()

  const [
    visitorRows,
    registrations,
    requests,
    businesses,
    conversations,
    businessInitiated,
    acquired,
    complimentary,
    activeRequests,
    completedRequests,
    publishedRequestIds,
    respondedRequestIds,
    allBusinessProfiles,
    opportunityFeedViewRows,
    paidSubscriptions,
  ] = await Promise.all([
    supabase
      .from('analytics_events')
      .select('visitor_id')
      .eq('event_type', 'page_view')
      .gte('created_at', since)
      .or('is_admin.is.null,is_admin.eq.false')
      .or('is_internal.is.null,is_internal.eq.false'),
    supabase.from('analytics_events').select('id', { count: 'exact', head: true }).eq('event_type', 'signup_completed').gte('created_at', since),
    supabase.from('cleaning_requests').select('id', { count: 'exact', head: true }).gte('published_at', since),
    supabase.from('business_profiles').select('id', { count: 'exact', head: true }).gte('created_at', since),
    supabase.from('conversations').select('id', { count: 'exact', head: true }).gte('created_at', since),
    supabase.from('conversations').select('id', { count: 'exact', head: true }).eq('initiated_by', 'business').gte('created_at', since),
    supabase.from('conversations').select('id', { count: 'exact', head: true }).not('customer_acquired_at', 'is', null).gte('created_at', since),
    supabase.from('business_subscriptions').select('business_id', { count: 'exact', head: true }).gt('complimentary_until', new Date().toISOString()),
    supabase.from('cleaning_requests').select('id', { count: 'exact', head: true }).eq('status', 'active'),
    supabase.from('cleaning_requests').select('id', { count: 'exact', head: true }).eq('status', 'completed').gte('published_at', since),
    supabase.from('cleaning_requests').select('id').gte('published_at', since),
    supabase.from('conversations').select('request_id').gte('created_at', since),
    supabase.from('business_profiles').select('logo_url, description, category_ids, zip'),
    supabase
      .from('analytics_events')
      .select('id', { count: 'exact', head: true })
      .eq('event_type', 'page_view')
      .eq('path', '/opportunities')
      .gte('created_at', since)
      .or('is_admin.is.null,is_admin.eq.false')
      .or('is_internal.is.null,is_internal.eq.false'),
    supabase
      .from('business_subscriptions')
      .select('status, subscription_plans(price_cents)')
      .eq('status', 'active')
      .not('stripe_subscription_id', 'is', null),
  ])

  const publishedIds = new Set((publishedRequestIds.data ?? []).map((r) => r.id))
  const respondedIds = new Set((respondedRequestIds.data ?? []).map((r) => r.request_id))
  const respondedCount = Array.from(publishedIds).filter((id) => respondedIds.has(id)).length

  const profiles = allBusinessProfiles.data ?? []
  const completeProfiles = profiles.filter(
    (p) => !!p.logo_url && !!p.description && Array.isArray(p.category_ids) && p.category_ids.length > 0 && !!p.zip
  ).length

  const paidPlans = (paidSubscriptions.data ?? []) as unknown as { subscription_plans: { price_cents: number } | null }[]
  const mrrCents = paidPlans.reduce((sum, row) => sum + (row.subscription_plans?.price_cents ?? 0), 0)

  return {
    visitors: new Set((visitorRows.data ?? []).map((r) => r.visitor_id)).size,
    registrations: registrations.count ?? 0,
    requestsPublished: requests.count ?? 0,
    businessesRegistered: businesses.count ?? 0,
    conversationsStarted: conversations.count ?? 0,
    businessInitiatedConversations: businessInitiated.count ?? 0,
    customersAcquiredSelfReported: acquired.count ?? 0,
    complimentaryGrantsActive: complimentary.count ?? 0,
    activeRequests: activeRequests.count ?? 0,
    completedRequests: completedRequests.count ?? 0,
    consumerResponseRate: publishedIds.size > 0 ? Math.round((respondedCount / publishedIds.size) * 100) : 0,
    businessProfileCompletionRate: profiles.length > 0 ? Math.round((completeProfiles / profiles.length) * 100) : 0,
    opportunityFeedViews: opportunityFeedViewRows.count ?? 0,
    subscriptionUpgrades: paidPlans.length,
    mrrCents,
  }
}

export interface ZipMarketRow {
  zip: string
  activeRequests: number
  activeBusinesses: number
  thin: boolean
}

// One row per ZIP with at least one active request or active business —
// serves both "requests/businesses by ZIP" and the market-health flag
// (a market thin on either side of the marketplace) from a single query
// pair rather than building the two separately.
export async function getZipMarketBreakdown(): Promise<ZipMarketRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()

  const [requestRows, businessRows] = await Promise.all([
    supabase.from('cleaning_requests').select('zip').eq('status', 'active'),
    supabase.from('business_profiles').select('zip'),
  ])

  const requestCounts = new Map<string, number>()
  for (const r of requestRows.data ?? []) {
    if (!r.zip) continue
    requestCounts.set(r.zip, (requestCounts.get(r.zip) ?? 0) + 1)
  }
  const businessCounts = new Map<string, number>()
  for (const b of businessRows.data ?? []) {
    if (!b.zip) continue
    businessCounts.set(b.zip, (businessCounts.get(b.zip) ?? 0) + 1)
  }

  const zips = new Set(Array.from(requestCounts.keys()).concat(Array.from(businessCounts.keys())))
  const rows: ZipMarketRow[] = Array.from(zips).map((zip) => {
    const activeRequests = requestCounts.get(zip) ?? 0
    const activeBusinesses = businessCounts.get(zip) ?? 0
    return { zip, activeRequests, activeBusinesses, thin: activeRequests === 0 || activeBusinesses === 0 }
  })

  return rows.sort((a, b) => b.activeRequests + b.activeBusinesses - (a.activeRequests + a.activeBusinesses))
}
