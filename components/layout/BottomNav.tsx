'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Compass, CalendarClock, MessagesSquare, Trophy, User } from 'lucide-react'

export default function BottomNav({ username }: { username: string | null }) {
  const pathname = usePathname()
  const profileHref = username ? `/u/${username}` : '/login'

  const items = [
    { href: '/', label: 'Discover', icon: Compass },
    { href: '/upcoming', label: 'Matches', icon: CalendarClock },
    { href: '/community', label: 'Community', icon: MessagesSquare },
    { href: '/leaderboard', label: 'Rankings', icon: Trophy },
    { href: profileHref, label: 'Profile', icon: User },
  ]

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-stretch border-t border-line bg-panel/95 backdrop-blur sm:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {items.map(({ href, label, icon: Icon }) => {
        const active = pathname === href
        return (
          <Link
            key={label}
            href={href}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              active ? 'text-accent' : 'text-muted'
            }`}
          >
            <Icon className="h-5 w-5" />
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
