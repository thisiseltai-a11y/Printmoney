import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BellOff } from 'lucide-react'
import { getCurrentUser } from '@/lib/supabase/server'
import { getNotifications, markAllNotificationsRead } from '@/lib/notifications'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Notifications: ${SITE_NAME}` }
export const dynamic = 'force-dynamic'

function timeAgo(iso: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 3600) return `${Math.max(1, Math.floor(seconds / 60))}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  return `${Math.floor(seconds / 86400)}d ago`
}

export default async function NotificationsPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/notifications')

  const notifications = await getNotifications(user.id, 50)
  await markAllNotificationsRead(user.id)

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <div className="flex items-center justify-between">
        <h1 className="font-grotesk text-2xl font-semibold text-ink">Notifications</h1>
        <Link href="/account" className="text-sm font-medium text-accent hover:underline">
          Notification settings
        </Link>
      </div>

      {notifications.length === 0 ? (
        <div className="mt-6 rounded-card border border-dashed border-line bg-white p-8 text-center">
          <BellOff className="mx-auto h-8 w-8 text-muted" />
          <p className="mt-3 text-sm text-muted">Nothing yet — we&apos;ll let you know when something matches.</p>
        </div>
      ) : (
        <div className="mt-6 space-y-2">
          {notifications.map((n) => (
            <Link
              key={n.id}
              href={n.link ?? '/notifications'}
              className={`block rounded-card border p-4 ${n.readAt ? 'border-line bg-white' : 'border-accent/30 bg-accentSoft'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-ink">{n.title}</p>
                <span className="shrink-0 text-xs text-muted/70">{timeAgo(n.createdAt)}</span>
              </div>
              {n.body && <p className="mt-1 text-sm text-muted">{n.body}</p>}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
