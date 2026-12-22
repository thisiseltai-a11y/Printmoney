// Stripe test-mode billing. Pricing stays admin-configurable
// (subscription_plans.price_cents) — Checkout Sessions are created with
// inline price_data instead of pre-synced Stripe Price IDs, so a price
// change in /admin/pricing takes effect on the very next checkout with no
// separate Stripe-dashboard sync step.
import Stripe from 'stripe'

let client: Stripe | null = null

export function stripeConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY
}

export function getStripe(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error('Stripe is not configured (missing STRIPE_SECRET_KEY).')
  if (!client) client = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2025-02-24.acacia' })
  return client
}

export function isStripeTestKey(key: string): boolean {
  return key.startsWith('sk_test_') || key.startsWith('rk_test_')
}
