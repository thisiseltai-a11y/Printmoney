'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Search, PlusCircle, MessagesSquare, User, Briefcase, Bookmark, LayoutDashboard } from 'lucide-react'

export default function BottomNav({ username, isBusiness }: { username: string | null; isBusiness: boolean }) {
  const pathname = usePathname()
  const profileHref = username ? '/account' : '/login'

  // Signed-out visitors get a "For businesses" tab instead of Messages —
  // messaging requires an account, but our launch strategy leads with
  // business registration, and mobile is the highest-traffic surface
  // (Facebook/Instagram ad clicks), so guests need this reachable without
  // digging for it.
  const items = isBusiness
    ? [
        { href: '/opportunities', label: 'Opportunities', icon: Briefcase },
        { href: '/saved', label: 'Saved', icon: Bookmark },
        { href: '/messages', label: 'Messages', icon: MessagesSquare },
        { href: '/business/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { href: profileHref, label: 'Profile', icon: User },
      ]
    : username
      ? [
          { href: '/', label: 'Home', icon: Home },
          { href: '/cleaners', label: 'Find', icon: Search },
          { href: '/post-request', label: 'Post', icon: PlusCircle },
          { href: '/messages', label: 'Messages', icon: MessagesSquare },
          { href: profileHref, label: 'Profile', icon: User },
        ]
      : [
          { href: '/', label: 'Home', icon: Home },
          { href: '/cleaners', label: 'Find', icon: Search },
          { href: '/post-request', label: 'Post', icon: PlusCircle },
          { href: '/for-businesses', label: 'Businesses', icon: Briefcase },
          { href: profileHref, label: 'Sign in', icon: User },
        ]

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-stretch border-t border-line bg-white/95 backdrop-blur sm:hidden"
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
