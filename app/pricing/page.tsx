import type { Metadata } from 'next'
import Link from 'next/link'
import { Check } from 'lucide-react'
import { getCurrentUser } from '@/lib/supabase/server'
import { getBusinessProfileByUserId } from '@/lib/businesses'
import { getEffectivePlan, getStripeCustomerId, getSubscriptionPlans } from '@/lib/subscriptions'
import { stripeConfigured } from '@/lib/stripe'
import { SITE_NAME } from '@/config/site'
import { startCheckoutAction, openBillingPortalAction } from './actions'

export const metadata: Metadata = {
  title: `Pricing: ${SITE_NAME}`,
  description: `Simple, honest pricing for cleaning businesses. Free to start, upgrade for more customer conversations.`,
  alternates: { canonical: '/pricing' },
}
export const dynamic = 'force-dynamic'

function formatPrice(cents: number): string {
  if (cents === 0) return 'Free'
  return `$${(cents / 100).toFixed(2)}/mo`
}

export default async function PricingPage({
  searchParams,
}: {
  searchParams: { coming_soon?: string; checkout?: string; error?: string }
}) {
  const [plans, user] = await Promise.all([getSubscriptionPlans(), getCurrentUser()])
  const business = user ? await getBusinessProfileByUserId(user.id) : null
  const effectivePlan = business ? await getEffectivePlan(business.id) : null
  const hasStripeCustomer = business ? !!(await getStripeCustomerId(business.id)) : false
  const billingLive = stripeConfigured()

  return (
    <div className="mx-auto max-w-4xl px-6 py-14">
      <h1 className="text-center font-grotesk text-3xl font-semibold text-ink">Simple, honest pricing</h1>
      <p className="mx-auto mt-2 max-w-xl text-center text-sm text-muted">
        Browsing and your first 5 customer conversations every month are always free. Prices shown are introductory
        and may change as we grow.
      </p>

      {searchParams.checkout === 'success' && (
        <p className="mx-auto mt-6 max-w-md rounded-sm border border-accent/30 bg-accentSoft px-4 py-3 text-center text-sm text-ink">
          You&apos;re upgraded. It may take a few seconds to reflect everywhere.
        </p>
      )}
      {searchParams.error && (
        <p className="mx-auto mt-6 max-w-md rounded-sm border border-red-400/30 bg-red-400/10 px-4 py-3 text-center text-sm text-critical">
          {searchParams.error}
        </p>
      )}
      {!billingLive && (
        <p className="mx-auto mt-6 max-w-md rounded-sm border border-accent/30 bg-accentSoft px-4 py-3 text-center text-sm text-ink">
          Online upgrades are coming soon. Want in early?{' '}
          <Link href="/contact" className="font-semibold text-accent hover:underline">
            Contact us
          </Link>{' '}
          and we&apos;ll get you set up.
        </p>
      )}
      {billingLive && business && hasStripeCustomer && (
        <p className="mx-auto mt-6 max-w-md text-center text-sm">
          <form action={openBillingPortalAction}>
            <button type="submit" className="font-medium text-accent hover:underline">
              Manage billing / cancel
            </button>
          </form>
        </p>
      )}

      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {plans.map((p) => {
          const isCurrent = effectivePlan?.plan.key === p.key
          return (
            <div key={p.id} className={`rounded-card border bg-white p-6 ${isCurrent ? 'border-accent ring-1 ring-accent' : 'border-line'}`}>
              {isCurrent && (
                <span className="mb-2 inline-block rounded-full bg-accentSoft px-2.5 py-0.5 text-xs font-medium text-accent">
                  Current plan
                </span>
              )}
              <p className="font-grotesk text-lg font-semibold text-ink">{p.name}</p>
              <p className="mt-1 text-2xl font-semibold text-ink">{formatPrice(p.priceCents)}</p>
              <p className="mt-1 text-xs text-muted">{p.monthlyConversationAllowance} new customer conversations/mo</p>
              <ul className="mt-4 space-y-2">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-muted">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    {f}
                  </li>
                ))}
              </ul>

              {isCurrent ? (
                <div className="mt-5 rounded-sm border border-line px-4 py-2 text-center text-sm font-medium text-muted">
                  You&apos;re on this plan
                </div>
              ) : p.priceCents === 0 ? (
                <Link
                  href={business ? '/business/dashboard' : '/business/onboarding'}
                  className="mt-5 block rounded-sm border border-line px-4 py-2 text-center text-sm font-semibold text-ink hover:border-accent/50"
                >
                  {business ? 'Switch to Free' : 'Get started free'}
                </Link>
              ) : billingLive && business ? (
                <form action={startCheckoutAction}>
                  <input type="hidden" name="planKey" value={p.key} />
                  <button
                    type="submit"
                    className="mt-5 block w-full rounded-sm bg-accent px-4 py-2 text-center text-sm font-semibold text-white hover:opacity-90"
                  >
                    Upgrade
                  </button>
                </form>
              ) : billingLive ? (
                <Link
                  href="/business/onboarding"
                  className="mt-5 block rounded-sm bg-accent px-4 py-2 text-center text-sm font-semibold text-white hover:opacity-90"
                >
                  Register your business
                </Link>
              ) : (
                <Link
                  href="/pricing?coming_soon=1#top"
                  className="mt-5 block rounded-sm bg-accent px-4 py-2 text-center text-sm font-semibold text-white hover:opacity-90"
                >
                  Upgrade
                </Link>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
