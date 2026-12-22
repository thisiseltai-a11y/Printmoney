'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Bell, Menu, User, PlusCircle, Briefcase } from 'lucide-react'
import { SITE_NAME } from '@/config/site'

interface BellNotification {
  id: number
  title: string
  body: string | null
  link: string | null
  readAt: string | null
  createdAt: string
}

function NotificationsBell() {
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState<BellNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await fetch('/api/notifications')
        const data = await res.json()
        if (!cancelled) {
          setNotifications(data.notifications ?? [])
          setUnreadCount(data.unreadCount ?? 0)
        }
      } catch {
        // best-effort — the bell just stays empty
      }
    }
    load()
    const interval = setInterval(load, 60_000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [])

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  function toggleOpen() {
    setOpen((v) => {
      const next = !v
      if (next && unreadCount > 0) {
        setUnreadCount(0)
        fetch('/api/notifications', { method: 'POST' }).catch(() => {})
      }
      return next
    })
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={toggleOpen}
        aria-label="Notifications"
        className="relative flex h-9 w-9 items-center justify-center rounded-sm text-muted hover:bg-panel hover:text-ink"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-accent" />
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-2 w-80 rounded-card border border-line bg-white p-2 shadow-card-hover">
          {notifications.length === 0 ? (
            <p className="p-3 text-sm text-muted">No notifications yet.</p>
          ) : (
            <div className="max-h-80 space-y-1 overflow-y-auto">
              {notifications.map((n) => (
                <Link
                  key={n.id}
                  href={n.link ?? '/notifications'}
                  className="block rounded-sm px-3 py-2 text-sm hover:bg-panel"
                >
                  <p className="font-medium text-ink">{n.title}</p>
                  {n.body && <p className="mt-0.5 text-xs text-muted">{n.body}</p>}
                </Link>
              ))}
            </div>
          )}
          <Link href="/notifications" className="mt-1 block rounded-sm px-3 py-2 text-center text-xs font-medium text-accent hover:bg-panel">
            View all
          </Link>
        </div>
      )}
    </div>
  )
}

export default function Topbar({
  userEmail,
  username,
  isBusiness,
  onMenuClick,
}: {
  userEmail: string | null
  username: string | null
  isBusiness: boolean
  onMenuClick: () => void
}) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-white/90 px-3 backdrop-blur sm:h-16 sm:gap-3 sm:px-6">
      <button
        onClick={onMenuClick}
        aria-label="Open menu"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm text-muted hover:bg-panel hover:text-ink sm:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      <Link href="/" className="font-grotesk text-base font-semibold text-ink sm:hidden">
        {SITE_NAME}
      </Link>

      <div className="flex-1" />

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {userEmail && (
          <Link
            href={isBusiness ? '/post-request' : '/for-businesses'}
            className="hidden items-center gap-1.5 rounded-sm border border-line px-3 py-2 text-sm font-medium text-ink transition hover:border-accent/50 sm:flex"
          >
            {isBusiness ? <PlusCircle className="h-4 w-4" /> : <Briefcase className="h-4 w-4" />}
            {isBusiness ? 'Post a request' : 'For businesses'}
          </Link>
        )}
        {userEmail && <NotificationsBell />}
        {userEmail ? (
          <Link
            href="/account"
            className="flex items-center gap-2 rounded-sm border border-line bg-panel px-3 py-2 text-sm text-ink transition hover:border-accent/50"
          >
            <User className="h-4 w-4 text-muted" />
            <span className="max-w-[10rem] truncate">{username ?? userEmail}</span>
          </Link>
        ) : (
          <>
            <Link
              href="/login"
              className="hidden rounded-sm border border-line px-4 py-2 text-sm font-semibold text-ink transition hover:border-accent/50 sm:inline-block"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
            >
              Sign up
            </Link>
          </>
        )}
      </div>
    </header>
  )
}
