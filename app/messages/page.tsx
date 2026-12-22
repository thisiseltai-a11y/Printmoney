import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { MessageSquare } from 'lucide-react'
import { getCurrentUser } from '@/lib/supabase/server'
import { getBusinessProfileByUserId, getBusinessProfileById } from '@/lib/businesses'
import { getUsernamesByIds } from '@/lib/userProfiles'
import { getRequestsByIds } from '@/lib/cleaningRequests'
import { getConversationsForUser } from '@/lib/messaging'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Messages: ${SITE_NAME}` }
export const dynamic = 'force-dynamic'

function timeAgo(iso: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`
  return `${Math.floor(seconds / 86400)}d`
}

export default async function MessagesInboxPage({
  searchParams,
}: {
  searchParams: { request?: string }
}) {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/messages')

  const myBusiness = await getBusinessProfileByUserId(user.id)
  let conversations = await getConversationsForUser(user.id, myBusiness?.id ?? null)

  const requestFilter = searchParams.request ? Number(searchParams.request) : null
  if (requestFilter) conversations = conversations.filter((c) => c.requestId === requestFilter)

  const businessIds = conversations.filter((c) => c.role === 'consumer').map((c) => c.businessId)
  const consumerIds = conversations.filter((c) => c.role === 'business').map((c) => c.consumerId)
  const [businesses, usernames, requests] = await Promise.all([
    Promise.all(Array.from(new Set(businessIds)).map((id) => getBusinessProfileById(id))),
    getUsernamesByIds(Array.from(new Set(consumerIds))),
    getRequestsByIds(conversations.map((c) => c.requestId)),
  ])
  const businessMap = new Map(businesses.filter((b): b is NonNullable<typeof b> => !!b).map((b) => [b.id, b]))

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Messages</h1>

      {conversations.length === 0 ? (
        <div className="mt-6 rounded-card border border-dashed border-line bg-white p-8 text-center">
          <MessageSquare className="mx-auto h-8 w-8 text-muted" />
          <p className="mt-3 text-sm text-muted">No conversations yet.</p>
          <Link
            href={myBusiness ? '/opportunities' : '/post-request'}
            className="mt-3 inline-block rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            {myBusiness ? 'Browse opportunities' : 'Post a request'}
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-2">
          {conversations.map((c) => {
            const otherName = c.role === 'consumer' ? businessMap.get(c.businessId)?.businessName ?? 'Business' : usernames.get(c.consumerId) ?? 'Customer'
            const request = requests.get(c.requestId)
            return (
              <Link key={c.id} href={`/messages/${c.id}`} className="flex items-center justify-between gap-3 rounded-card border border-line bg-white p-4 hover:border-accent/50">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{otherName}</p>
                  <p className="truncate text-xs text-muted">
                    {request ? `${request.zip} · ` : ''}
                    {c.lastMessageBody ?? 'Say hello'}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted/70">{c.lastMessageAt ? timeAgo(c.lastMessageAt) : ''}</span>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
