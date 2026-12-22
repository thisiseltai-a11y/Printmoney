import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect, notFound } from 'next/navigation'
import { ArrowLeft, CheckCircle2, Flag, ShieldOff } from 'lucide-react'
import { getCurrentUser } from '@/lib/supabase/server'
import { getBusinessProfileById } from '@/lib/businesses'
import { getUsername } from '@/lib/userProfiles'
import { getRequestById } from '@/lib/cleaningRequests'
import { getConversationById, getMessages } from '@/lib/messaging'
import { hasBlocked } from '@/lib/trustSafety'
import { SITE_NAME } from '@/config/site'
import MessageThread from '@/components/messages/MessageThread'
import { markAcquiredAction, blockParticipantAction, reportParticipantAction } from './actions'

export const metadata: Metadata = { title: `Conversation: ${SITE_NAME}` }
export const dynamic = 'force-dynamic'

export default async function ConversationPage({ params }: { params: { id: string } }) {
  const id = Number(params.id)
  if (!Number.isFinite(id)) notFound()

  const user = await getCurrentUser()
  if (!user) redirect(`/login?return=/messages/${id}`)

  const conversation = await getConversationById(id)
  if (!conversation) notFound()

  const business = await getBusinessProfileById(conversation.businessId)
  const isConsumer = user.id === conversation.consumerId
  const isBusinessOwner = business?.userId === user.id
  if (!isConsumer && !isBusinessOwner) notFound()

  const [request, consumerUsername, messages] = await Promise.all([
    getRequestById(conversation.requestId),
    getUsername(conversation.consumerId),
    getMessages(id),
  ])

  const otherPartyName = isConsumer ? business?.businessName ?? 'Business' : consumerUsername ?? 'Customer'
  const otherUserId = isConsumer ? business?.userId : conversation.consumerId
  const iBlockedThem = otherUserId ? await hasBlocked(user.id, otherUserId) : false

  return (
    <div className="mx-auto max-w-2xl px-6 py-8">
      <Link href="/messages" className="flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" />
        Back to messages
      </Link>

      <div className="mt-3 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-grotesk text-xl font-semibold text-ink">{otherPartyName}</h1>
          {request && <p className="text-xs text-muted">{request.zip} cleaning request</p>}
        </div>
        {isBusinessOwner && !conversation.customerAcquiredAt && (
          <form action={markAcquiredAction}>
            <input type="hidden" name="conversationId" value={id} />
            <button type="submit" className="flex items-center gap-1 rounded-sm border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent/50">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mark customer acquired
            </button>
          </form>
        )}
        {isBusinessOwner && conversation.customerAcquiredAt && (
          <span className="flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Customer acquired
          </span>
        )}
      </div>

      <div className="mt-2 flex items-center gap-3">
        {!iBlockedThem && (
          <form action={blockParticipantAction}>
            <input type="hidden" name="conversationId" value={id} />
            <button type="submit" className="flex items-center gap-1 text-xs font-medium text-muted hover:text-critical">
              <ShieldOff className="h-3.5 w-3.5" />
              Block
            </button>
          </form>
        )}
        <details className="relative">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-muted hover:text-critical">
            <Flag className="h-3.5 w-3.5" />
            Report
          </summary>
          <form action={reportParticipantAction} className="absolute left-0 top-6 z-10 w-64 space-y-2 rounded-card border border-line bg-white p-3 shadow-card-hover">
            <input type="hidden" name="conversationId" value={id} />
            <textarea name="reason" required rows={2} placeholder="What happened?" className="field-input h-auto resize-none py-2 text-xs" />
            <button type="submit" className="w-full rounded-sm bg-critical px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90">
              Submit report
            </button>
          </form>
        </details>
      </div>

      {iBlockedThem ? (
        <div className="mt-5 rounded-card border border-line bg-panel p-4 text-sm text-muted">
          You&apos;ve blocked this {isConsumer ? 'business' : 'customer'}. Unblock them from{' '}
          <Link href="/account" className="text-accent hover:underline">
            Account settings
          </Link>{' '}
          to message again.
        </div>
      ) : (
        <div className="mt-5 rounded-card border border-line bg-white p-4">
          <MessageThread
            conversationId={id}
            currentUserId={user.id}
            initialMessages={messages.map((m) => ({ id: m.id, senderId: m.senderId, body: m.body, createdAt: m.createdAt }))}
          />
        </div>
      )}
    </div>
  )
}
