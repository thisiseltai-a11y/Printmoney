import { NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { getStripe, stripeConfigured } from '@/lib/stripe'
import { syncStripeSubscription, updateSubscriptionStatusByStripeId } from '@/lib/subscriptions'

export const dynamic = 'force-dynamic'

function toIso(unixSeconds: number | null | undefined): string | null {
  return unixSeconds ? new Date(unixSeconds * 1000).toISOString() : null
}

export async function POST(req: Request) {
  if (!stripeConfigured() || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Stripe webhook is not configured.' }, { status: 503 })
  }

  const signature = req.headers.get('stripe-signature')
  if (!signature) return NextResponse.json({ error: 'Missing signature.' }, { status: 400 })

  const body = await req.text()
  const stripe = getStripe()

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET)
  } catch {
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 })
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session
      const businessId = Number(session.metadata?.businessId)
      const planId = Number(session.metadata?.planId)
      const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id
      const subscriptionId = typeof session.subscription === 'string' ? session.subscription : session.subscription?.id

      if (Number.isFinite(businessId) && Number.isFinite(planId) && customerId && subscriptionId) {
        const subscription = await stripe.subscriptions.retrieve(subscriptionId)
        await syncStripeSubscription({
          businessId,
          planId,
          status: subscription.status === 'past_due' ? 'past_due' : 'active',
          stripeCustomerId: customerId,
          stripeSubscriptionId: subscriptionId,
          currentPeriodEnd: toIso(subscription.current_period_end),
        })
      }
      break
    }

    case 'customer.subscription.updated': {
      const subscription = event.data.object as Stripe.Subscription
      const status = subscription.status === 'canceled' ? 'canceled' : subscription.status === 'past_due' ? 'past_due' : 'active'
      await updateSubscriptionStatusByStripeId(subscription.id, status, toIso(subscription.current_period_end))
      break
    }

    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription
      await updateSubscriptionStatusByStripeId(subscription.id, 'canceled', toIso(subscription.current_period_end))
      break
    }

    default:
      break
  }

  return NextResponse.json({ received: true })
}
