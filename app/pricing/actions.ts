'use server'

import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/server'
import { getBusinessProfileByUserId } from '@/lib/businesses'
import { getPlanByKey, getStripeCustomerId, saveStripeCustomerId } from '@/lib/subscriptions'
import { getStripe, stripeConfigured } from '@/lib/stripe'
import { SITE_URL } from '@/config/site'

function baseUrl(): string {
  return process.env.NEXT_PUBLIC_BASE_URL || SITE_URL
}

async function requireOwnBusiness() {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/pricing')
  const business = await getBusinessProfileByUserId(user.id)
  if (!business) redirect('/business/onboarding')
  return { user, business }
}

// Creates a Stripe Checkout Session for the chosen plan and redirects the
// business there. Pricing comes straight from subscription_plans.price_cents
// via inline price_data (no pre-synced Stripe Price id to keep in sync) —
// a price change in /admin/pricing takes effect on the very next checkout.
export async function startCheckoutAction(formData: FormData) {
  if (!stripeConfigured()) redirect('/pricing?error=' + encodeURIComponent('Billing is not configured yet.'))
  const { user, business } = await requireOwnBusiness()

  const planKey = String(formData.get('planKey') || '')
  const plan = await getPlanByKey(planKey)
  if (!plan || plan.priceCents <= 0) redirect('/pricing?error=' + encodeURIComponent('Unknown plan.'))

  const stripe = getStripe()
  let customerId = await getStripeCustomerId(business.id)
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email ?? undefined,
      name: business.businessName,
      metadata: { businessId: String(business.id) },
    })
    customerId = customer.id
    await saveStripeCustomerId(business.id, customerId)
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    line_items: [
      {
        price_data: {
          currency: 'usd',
          product_data: { name: `${plan.name} plan` },
          unit_amount: plan.priceCents,
          recurring: { interval: 'month' },
        },
        quantity: 1,
      },
    ],
    metadata: { businessId: String(business.id), planId: String(plan.id) },
    subscription_data: { metadata: { businessId: String(business.id), planId: String(plan.id) } },
    success_url: `${baseUrl()}/pricing?checkout=success`,
    cancel_url: `${baseUrl()}/pricing?checkout=canceled`,
  })

  if (!session.url) redirect('/pricing?error=' + encodeURIComponent('Could not start checkout.'))
  redirect(session.url)
}

// Self-serve cancellation/payment-method management via Stripe's hosted
// Billing Portal — only reachable once a business has a real Stripe
// customer id on file (i.e. has been through Checkout at least once).
export async function openBillingPortalAction() {
  if (!stripeConfigured()) redirect('/pricing?error=' + encodeURIComponent('Billing is not configured yet.'))
  const { business } = await requireOwnBusiness()

  const customerId = await getStripeCustomerId(business.id)
  if (!customerId) redirect('/pricing?error=' + encodeURIComponent('No billing account on file yet.'))

  const stripe = getStripe()
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: `${baseUrl()}/pricing`,
  })
  redirect(session.url)
}
