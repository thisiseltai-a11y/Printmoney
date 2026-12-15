'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Swords, Trophy, Puzzle, CircleUserRound } from 'lucide-react'

// Teams deliberately has no slot here — Apple's own guidance caps a mobile
// tab bar at 5 items before it starts feeling cluttered, and Teams is both
// the newest, least-used feature and already reachable via the Leaderboard
// page's own Teams tab (and the homepage's Teams preview), so it's not a
// dead end without a persistent bottom-nav slot.
const TABS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/arena', label: 'Arena', icon: Swords },
  { href: '/leaderboard', label: 'Leaders', icon: Trophy },
  { href: '/puzzle', label: 'Puzzle', icon: Puzzle },
  { href: '/profile', label: 'Profile', icon: CircleUserRound },
]

// Mobile fixed tab bar. The desktop equivalent is the Navbar top nav.
export default function BottomNav() {
  const pathname = usePathname()

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 flex border-t border-line bg-bg/95 backdrop-blur sm:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {TABS.map(({ href, label, icon: Icon }) => {
        const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
        return (
          <Link
            key={href}
            href={href}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${
              active ? 'text-lime' : 'text-muted'
            }`}
          >
            <Icon className="h-5 w-5" strokeWidth={active ? 2.5 : 2} />
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
