import type { Metadata } from 'next'
import Link from 'next/link'
import { Check, MessageSquare, Search, Zap, Bell } from 'lucide-react'
import { getCurrentUser } from '@/lib/supabase/server'
import { getBusinessProfileByUserId } from '@/lib/businesses'
import { getSubscriptionPlans } from '@/lib/subscriptions'
import { SITE_NAME, LAUNCH_MARKET_NAME } from '@/config/site'

export const metadata: Metadata = {
  title: `For cleaning businesses: ${SITE_NAME}`,
  description: `List your cleaning business free and get matched with customers near you. Self-serve signup, no sales call required.`,
  alternates: { canonical: '/for-businesses' },
}
export const dynamic = 'force-dynamic'

function formatPrice(cents: number): string {
  if (cents === 0) return 'Free'
  return `$${(cents / 100).toFixed(2)}/mo`
}

export default async function ForBusinessesPage() {
  const user = await getCurrentUser()
  const business = user ? await getBusinessProfileByUserId(user.id) : null
  const plans = await getSubscriptionPlans()

  const ctaHref = business ? '/business/dashboard' : user ? '/business/onboarding' : '/signup?return=/business/onboarding'

  return (
    <div>
      <section className="border-b border-line bg-panel/60">
        <div className="mx-auto max-w-4xl px-6 py-16 text-center">
          <h1 className="font-grotesk text-3xl font-semibold text-ink sm:text-4xl">
            Your next cleaning customer could be right here.
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-base text-muted">
            {SITE_NAME} is a free directory and request board for {LAUNCH_MARKET_NAME} cleaning businesses — browse
            real customer requests and message them directly. We&apos;re not a lead-gen agency: we never sell your
            contact info or resell your leads.
          </p>
          <Link
            href={ctaHref}
            className="mt-6 inline-block rounded-sm bg-accent px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90"
          >
            {business ? 'Go to your dashboard' : 'Get started free'}
          </Link>

          <ul className="mx-auto mt-8 grid max-w-xl gap-x-6 gap-y-2 text-left text-sm text-muted sm:grid-cols-2">
            {[
              'Registration is free',
              'Business profiles are free',
              'Shareable business profile link',
              'Browsing opportunities is free',
              '5 free new customer conversations/mo',
              'Relevant opportunity alerts available',
              'No commission on completed jobs',
              'No hidden fees',
              'No guaranteed customers or bookings',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-6 py-14">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Search, title: 'Browse for free', body: 'See every open request in your service area — no account required to look.' },
            { icon: MessageSquare, title: 'Message directly', body: 'Reach out to customers yourself. 5 new customer conversations a month, free.' },
            { icon: Bell, title: 'Get notified of matches', body: 'Turn on alerts and we\u2019ll let you know when a new request matches your services and area.' },
            { icon: Zap, title: 'Upgrade only if you want more', body: 'Need more than 5 a month? Upgrade any time — there\u2019s never a per-job fee.' },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title}>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accentSoft text-accent">
                <Icon className="h-5 w-5" />
              </div>
              <p className="mt-3 font-grotesk text-base font-semibold text-ink">{title}</p>
              <p className="mt-1 text-sm text-muted">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {plans.length > 0 && (
        <section className="border-t border-line bg-panel/60">
          <div className="mx-auto max-w-4xl px-6 py-14">
            <h2 className="text-center font-grotesk text-2xl font-semibold text-ink">Simple, honest pricing</h2>
            <p className="mt-2 text-center text-sm text-muted">Prices shown are introductory and may change as we grow.</p>
            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              {plans.map((p) => (
                <div key={p.id} className="rounded-card border border-line bg-white p-6">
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
                </div>
              ))}
            </div>
            <p className="mt-6 text-center text-sm">
              <Link href="/pricing" className="font-medium text-accent hover:underline">
                See full pricing details
              </Link>
            </p>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-2xl px-6 py-14 text-center">
        <Link
          href={ctaHref}
          className="inline-block rounded-sm bg-accent px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90"
        >
          {business ? 'Go to your dashboard' : 'Get started free'}
        </Link>
      </section>
    </div>
  )
}
