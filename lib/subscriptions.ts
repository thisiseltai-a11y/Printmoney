// Subscription plans + entitlements. The schema and admin pricing controls
// are fully real; Stripe checkout itself is intentionally stubbed this
// pass ("Coming soon" in the UI) — see lib/messaging.ts for where the
// allowance this resolves actually gets enforced.
import { getSupabase, dbConfigured } from './supabase'

export interface SubscriptionPlan {
  id: number
  key: string
  name: string
  priceCents: number
  monthlyConversationAllowance: number
  features: string[]
  sortOrder: number
  enabled: boolean
}

function mapPlan(row: {
  id: number
  key: string
  name: string
  price_cents: number
  monthly_conversation_allowance: number
  features: unknown
  sort_order: number
  enabled: boolean
}): SubscriptionPlan {
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    priceCents: row.price_cents,
    monthlyConversationAllowance: row.monthly_conversation_allowance,
    features: Array.isArray(row.features) ? (row.features as string[]) : [],
    sortOrder: row.sort_order,
    enabled: row.enabled,
  }
}

export async function getSubscriptionPlans(includeDisabled = false): Promise<SubscriptionPlan[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  let query = supabase.from('subscription_plans').select('*').order('sort_order')
  if (!includeDisabled) query = query.eq('enabled', true)
  const { data } = await query
  return (data ?? []).map(mapPlan)
}

export async function getPlanByKey(key: string): Promise<SubscriptionPlan | null> {
  if (!dbConfigured()) return null
  const supabase = getSupabase()
  const { data } = await supabase.from('subscription_plans').select('*').eq('key', key).maybeSingle()
  return data ? mapPlan(data) : null
}

export interface EffectivePlan {
  plan: SubscriptionPlan
  isComplimentary: boolean
  complimentaryUntil: string | null
}

// Resolves what a business is actually entitled to right now: its stored
// plan, unless a complimentary grant lapsed with no real Stripe
// subscription behind it, in which case it falls back to Free. Checked at
// read time rather than swept by a cron — simpler, and correct the moment
// anyone looks.
export async function getEffectivePlan(businessId: number): Promise<EffectivePlan> {
  const freePlan = (await getPlanByKey('free')) ?? {
    id: 0,
    key: 'free',
    name: 'Free',
    priceCents: 0,
    monthlyConversationAllowance: 5,
    features: [],
    sortOrder: 0,
    enabled: true,
  }

  if (!dbConfigured()) return { plan: freePlan, isComplimentary: false, complimentaryUntil: null }
  const supabase = getSupabase()
  const { data } = await supabase
    .from('business_subscriptions')
    .select('plan_id, complimentary_until, stripe_subscription_id, subscription_plans(*)')
    .eq('business_id', businessId)
    .maybeSingle()

  if (!data) return { plan: freePlan, isComplimentary: false, complimentaryUntil: null }

  const row = data as unknown as {
    plan_id: number
    complimentary_until: string | null
    stripe_subscription_id: string | null
    subscription_plans: Parameters<typeof mapPlan>[0] | null
  }

  const complimentaryActive = !!row.complimentary_until && new Date(row.complimentary_until) > new Date()
  const hasRealSubscription = !!row.stripe_subscription_id

  if (!complimentaryActive && !hasRealSubscription && row.complimentary_until) {
    // Grant lapsed and there's no real paid subscription behind it — back
    // to Free, regardless of what plan_id still says on the row.
    return { plan: freePlan, isComplimentary: false, complimentaryUntil: row.complimentary_until }
  }

  const plan = row.subscription_plans ? mapPlan(row.subscription_plans) : freePlan
  return { plan, isComplimentary: complimentaryActive, complimentaryUntil: row.complimentary_until }
}

export interface SubscriptionStatus {
  planName: string
  isComplimentary: boolean
  complimentaryUntil: string | null
}

// Batched sibling of getEffectivePlan(), for admin list views — one query
// instead of one per business. Businesses with no business_subscriptions
// row at all are left out of the returned map; callers should treat a
// missing entry as the Free plan, same as getEffectivePlan() does.
export async function getSubscriptionStatusesByBusinessIds(businessIds: number[]): Promise<Map<number, SubscriptionStatus>> {
  const statuses = new Map<number, SubscriptionStatus>()
  if (!dbConfigured() || businessIds.length === 0) return statuses

  const supabase = getSupabase()
  const { data } = await supabase
    .from('business_subscriptions')
    .select('business_id, complimentary_until, stripe_subscription_id, subscription_plans(*)')
    .in('business_id', businessIds)

  for (const row of (data ?? []) as unknown as {
    business_id: number
    complimentary_until: string | null
    stripe_subscription_id: string | null
    subscription_plans: Parameters<typeof mapPlan>[0] | null
  }[]) {
    const complimentaryActive = !!row.complimentary_until && new Date(row.complimentary_until) > new Date()
    const hasRealSubscription = !!row.stripe_subscription_id
    const lapsed = !complimentaryActive && !hasRealSubscription && !!row.complimentary_until
    statuses.set(row.business_id, {
      planName: lapsed || !row.subscription_plans ? 'Free' : mapPlan(row.subscription_plans).name,
      isComplimentary: complimentaryActive,
      complimentaryUntil: row.complimentary_until,
    })
  }
  return statuses
}

function currentMonthKey(): string {
  const now = new Date()
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`
}

export async function getConversationUsageThisMonth(businessId: number): Promise<number> {
  if (!dbConfigured()) return 0
  const supabase = getSupabase()
  const { data } = await supabase
    .from('conversation_usage')
    .select('used_count')
    .eq('business_id', businessId)
    .eq('month', currentMonthKey())
    .maybeSingle()
  return data?.used_count ?? 0
}

export class SubscriptionError extends Error {}

// Admin-only: grant a business free access to a plan's allowance for N
// days with no Stripe involvement — the MVP's "30-day founding-business
// comp access."
export async function grantComplimentaryAccess(
  businessId: number,
  planKey: string,
  days: number,
  grantedByAdminId: string
): Promise<void> {
  if (!dbConfigured()) throw new SubscriptionError('Marketplace database is not configured.')
  const plan = await getPlanByKey(planKey)
  if (!plan) throw new SubscriptionError(`Unknown plan "${planKey}".`)

  const supabase = getSupabase()
  const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
  const { error } = await supabase.from('business_subscriptions').upsert(
    {
      business_id: businessId,
      plan_id: plan.id,
      status: 'active',
      complimentary_until: until,
      granted_by_admin_id: grantedByAdminId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'business_id' }
  )
  if (error) throw new SubscriptionError(error.message)
}

// Admin-only: end a complimentary grant's effect immediately. Sets
// complimentary_until to now rather than deleting the row, so the grant
// (who gave it, when, for how long it was originally meant to run) stays
// visible for audit history — getEffectivePlan() already treats a past
// complimentary_until with no real Stripe subscription as Free.
export async function revokeComplimentaryAccess(businessId: number): Promise<void> {
  if (!dbConfigured()) throw new SubscriptionError('Marketplace database is not configured.')
  const supabase = getSupabase()
  const { error } = await supabase
    .from('business_subscriptions')
    .update({ complimentary_until: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('business_id', businessId)
  if (error) throw new SubscriptionError(error.message)
}
