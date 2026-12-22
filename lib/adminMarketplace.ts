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
  }
  if (!dbConfigured()) return empty
  const supabase = getSupabase()
  const since = new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000).toISOString()

  const [visitorRows, registrations, requests, businesses, conversations, businessInitiated, acquired, complimentary] = await Promise.all([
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
  ])

  return {
    visitors: new Set((visitorRows.data ?? []).map((r) => r.visitor_id)).size,
    registrations: registrations.count ?? 0,
    requestsPublished: requests.count ?? 0,
    businessesRegistered: businesses.count ?? 0,
    conversationsStarted: conversations.count ?? 0,
    businessInitiatedConversations: businessInitiated.count ?? 0,
    customersAcquiredSelfReported: acquired.count ?? 0,
    complimentaryGrantsActive: complimentary.count ?? 0,
  }
}
