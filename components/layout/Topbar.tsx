'use client'

import Link from 'next/link'
import { Menu, User } from 'lucide-react'

export default function Topbar({
  userEmail,
  onMenuClick,
}: {
  userEmail: string | null
  onMenuClick: () => void
}) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-panel/90 px-4 backdrop-blur sm:px-6">
      <button
        onClick={onMenuClick}
        aria-label="Open menu"
        className="flex h-9 w-9 items-center justify-center rounded-sm text-muted hover:bg-raised hover:text-ink sm:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      <span className="font-grotesk text-sm font-semibold text-ink sm:hidden">SharpEdge</span>

      <div className="ml-auto flex items-center gap-3">
        {userEmail ? (
          <Link
            href="/account"
            className="flex items-center gap-2 rounded-sm border border-line bg-raised px-3 py-2 text-sm text-ink transition hover:border-accent/50"
          >
            <User className="h-4 w-4 text-muted" />
            <span className="max-w-[10rem] truncate">{userEmail}</span>
          </Link>
        ) : (
          <Link
            href="/login"
            className="rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-bg transition hover:opacity-90"
          >
            Sign in
          </Link>
        )}
      </div>
    </header>
  )
}
