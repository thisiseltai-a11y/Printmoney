import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/server'
import { getBusinessProfileByUserId, getBusinessProfileById } from '@/lib/businesses'
import { getRequestById, getRequestsByConsumer } from '@/lib/cleaningRequests'
import { getOrCreateConversation, AllowanceExceededError, MessagingError } from '@/lib/messaging'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Start a conversation: ${SITE_NAME}` }
export const dynamic = 'force-dynamic'

// Resolves which direction a new conversation is being started in —
// a business replying to an opportunity (?requestId=) or a consumer
// reaching out to a business from its profile page (?businessId=,
// optionally with ?requestId= once they've picked which request it's
// about) — then creates/finds the conversation and lands on its thread.
export default async function NewConversationPage({
  searchParams,
}: {
  searchParams: { requestId?: string; businessId?: string }
}) {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=' + encodeURIComponent(`/messages/new?${new URLSearchParams(searchParams as Record<string, string>).toString()}`))

  const requestId = searchParams.requestId ? Number(searchParams.requestId) : null
  const businessIdParam = searchParams.businessId ? Number(searchParams.businessId) : null

  const myBusiness = await getBusinessProfileByUserId(user.id)

  // Business replying to an opportunity it found in its own feed.
  if (requestId && myBusiness && !businessIdParam) {
    const request = await getRequestById(requestId)
    if (!request) redirect('/opportunities')

    try {
      const conversation = await getOrCreateConversation(requestId, request.consumerId, myBusiness.id, 'business')
      redirect(`/messages/${conversation.id}`)
    } catch (err) {
      if (err instanceof AllowanceExceededError) {
        return (
          <div className="mx-auto max-w-md px-6 py-16 text-center">
            <h1 className="font-grotesk text-xl font-semibold text-ink">You&apos;re out of free conversations this month</h1>
            <p className="mt-2 text-sm text-muted">{err.message}</p>
            <Link href="/pricing" className="mt-5 inline-block rounded-sm bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
              See upgrade options
            </Link>
          </div>
        )
      }
      if (err instanceof MessagingError) redirect('/opportunities?error=' + encodeURIComponent(err.message))
      throw err
    }
  }

  // Consumer reaching out from a business's profile page.
  if (businessIdParam) {
    const business = await getBusinessProfileById(businessIdParam)
    if (!business) redirect('/cleaners')

    if (requestId) {
      try {
        const conversation = await getOrCreateConversation(requestId, user.id, business.id, 'consumer')
        redirect(`/messages/${conversation.id}`)
      } catch (err) {
        if (err instanceof MessagingError && !(err instanceof AllowanceExceededError)) redirect(`/businesses/${business.id}`)
        throw err
      }
    }

    const myRequests = (await getRequestsByConsumer(user.id)).filter((r) => r.status === 'active')

    if (myRequests.length === 0) {
      return (
        <div className="mx-auto max-w-md px-6 py-16 text-center">
          <h1 className="font-grotesk text-xl font-semibold text-ink">Post a request first</h1>
          <p className="mt-2 text-sm text-muted">
            So {business.businessName} knows what you need, post a cleaning request — it only takes a minute.
          </p>
          <Link href={`/post-request?zip=${business.zip ?? ''}`} className="mt-5 inline-block rounded-sm bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
            Post a request
          </Link>
        </div>
      )
    }

    if (myRequests.length === 1) {
      const conversation = await getOrCreateConversation(myRequests[0].id, user.id, business.id, 'consumer')
      redirect(`/messages/${conversation.id}`)
    }

    return (
      <div className="mx-auto max-w-md px-6 py-16">
        <h1 className="font-grotesk text-xl font-semibold text-ink">Which request is this about?</h1>
        <div className="mt-4 space-y-2">
          {myRequests.map((r) => (
            <Link
              key={r.id}
              href={`/messages/new?businessId=${business.id}&requestId=${r.id}`}
              className="block rounded-card border border-line bg-white p-4 text-sm font-medium text-ink hover:border-accent/50"
            >
              Request in {r.zip}
              {r.details ? ` — ${r.details.slice(0, 60)}` : ''}
            </Link>
          ))}
        </div>
      </div>
    )
  }

  redirect('/messages')
}
