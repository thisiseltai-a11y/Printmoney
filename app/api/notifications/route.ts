import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getNotifications, getUnreadCount, markAllNotificationsRead } from '@/lib/notifications'

export const dynamic = 'force-dynamic'

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ notifications: [], unreadCount: 0 })

  const [notifications, unreadCount] = await Promise.all([getNotifications(user.id, 8), getUnreadCount(user.id)])
  return NextResponse.json({ notifications, unreadCount })
}

export async function POST() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ ok: false }, { status: 401 })
  await markAllNotificationsRead(user.id)
  return NextResponse.json({ ok: true })
}
