'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import type { Player } from '@/lib/session'
import LichessLoginButton from './LichessLoginButton'

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/arena', label: 'Arena' },
  { href: '/leaderboard', label: 'Leaderboard' },
  { href: '/teams', label: 'Teams' },
  { href: '/puzzle', label: 'Puzzle' },
  { href: '/profile', label: 'Profile' },
]

// Always-visible header bar (logo + login/avatar) on every breakpoint. The
// Home/Arena/Leaderboard/Teams/Profile links only show on desktop — on
// mobile that navigation lives in the fixed BottomNav tab bar instead.
export default function Navbar({ player }: { player: Player | null }) {
  const pathname = usePathname()

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 text-ink">
          <Image src="/rokade-mark.png" alt="Rokade" width={111} height={66} className="h-7 w-auto" priority />
          <span className="font-grotesk text-lg font-semibold tracking-tight">Rokade</span>
        </Link>
        <nav className="hidden items-center gap-1 sm:flex">
          {LINKS.map((link) => {
            const active = link.href === '/' ? pathname === '/' : pathname.startsWith(link.href)
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-sm px-3 py-2 text-sm font-medium transition ${
                  active ? 'text-lime' : 'text-muted hover:text-ink'
                }`}
              >
                {link.label}
              </Link>
            )
          })}
        </nav>
        <LichessLoginButton player={player} />
      </div>
    </header>
  )
}
