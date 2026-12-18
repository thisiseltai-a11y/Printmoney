'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Compass,
  Radio,
  CalendarClock,
  ListChecks,
  MessagesSquare,
  Trophy,
  Target,
  Settings,
  X,
  ClipboardList,
  User,
  Users,
  Heart,
  ShieldCheck,
} from 'lucide-react'
import { SITE_NAME } from '@/config/site'
import { SUPPORTED_COMPETITIONS } from '@/lib/footballData'

const MAIN_ITEMS = [
  { href: '/', label: 'Discover', icon: Compass },
  { href: '/live', label: 'Live Matches', icon: Radio },
  { href: '/upcoming', label: 'Upcoming Matches', icon: CalendarClock },
  { href: '/results', label: 'Results', icon: ListChecks },
  { href: '/community', label: 'Community', icon: MessagesSquare },
  { href: '/leaderboard', label: 'Leaderboards', icon: Trophy },
]

function NavLink({
  href,
  active,
  onNavigate,
  children,
}: {
  href: string
  active: boolean
  onNavigate?: () => void
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={`block rounded-sm px-3 py-2 text-sm font-medium transition ${
        active ? 'bg-accent/15 text-accent' : 'text-muted hover:bg-raised hover:text-ink'
      }`}
    >
      {children}
    </Link>
  )
}

// `onNavigate` closes the mobile slide-over drawer the instant a link is
// clicked, so navigating doesn't leave the drawer hanging open over the new
// page until the user separately taps the backdrop or the X. The desktop
// sidebar passes nothing — it's always open, there's nothing to close.
function SidebarContent({
  username,
  isAdmin,
  onNavigate,
}: {
  username: string | null
  isAdmin: boolean
  onNavigate?: () => void
}) {
  const pathname = usePathname()

  return (
    <div className="flex h-full flex-col">
      <Link href="/" onClick={onNavigate} className="flex items-center gap-2 px-3 py-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-accent text-bg">
          <Target className="h-4 w-4" />
        </div>
        <span className="font-grotesk text-lg font-semibold text-ink">{SITE_NAME}</span>
      </Link>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-6">
        <div className="space-y-1">
          {MAIN_ITEMS.map(({ href, label, icon: Icon }) => (
            <NavLink key={href} href={href} active={pathname === href} onNavigate={onNavigate}>
              <span className="flex items-center gap-2">
                <Icon className="h-4 w-4" />
                {label}
              </span>
            </NavLink>
          ))}
        </div>

        <div>
          <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-muted/70">Competitions</p>
          <div className="space-y-1">
            {SUPPORTED_COMPETITIONS.map((c) => (
              <NavLink key={c.code} href={`/leagues/${c.code}`} active={pathname === `/leagues/${c.code}`} onNavigate={onNavigate}>
                <span className="flex items-center gap-2">
                  <Trophy className="h-4 w-4" />
                  {c.name}
                </span>
              </NavLink>
            ))}
          </div>
        </div>

        {username && (
          <div>
            <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-muted/70">You</p>
            <div className="space-y-1">
              <NavLink href="/me/predictions" active={pathname === '/me/predictions'} onNavigate={onNavigate}>
                <span className="flex items-center gap-2">
                  <ClipboardList className="h-4 w-4" />
                  My Predictions
                </span>
              </NavLink>
              <NavLink href={`/u/${username}`} active={pathname === `/u/${username}`} onNavigate={onNavigate}>
                <span className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  My Profile
                </span>
              </NavLink>
              <NavLink href="/groups" active={pathname === '/groups' || pathname.startsWith('/groups/')} onNavigate={onNavigate}>
                <span className="flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  My Groups
                </span>
              </NavLink>
              <NavLink href="/following" active={pathname === '/following'} onNavigate={onNavigate}>
                <span className="flex items-center gap-2">
                  <Heart className="h-4 w-4" />
                  Following
                </span>
              </NavLink>
            </div>
          </div>
        )}

        <div>
          <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-muted/70">Account</p>
          <div className="space-y-1">
            <NavLink href="/account" active={pathname === '/account'} onNavigate={onNavigate}>
              <span className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                Settings
              </span>
            </NavLink>
            <NavLink href="/contact" active={pathname === '/contact'} onNavigate={onNavigate}>
              <span className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4" />
                Help &amp; Support
              </span>
            </NavLink>
          </div>
        </div>

        {isAdmin && (
          <div>
            <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-muted/70">Admin</p>
            <div className="space-y-1">
              <NavLink href="/admin" active={pathname === '/admin' || pathname.startsWith('/admin/')} onNavigate={onNavigate}>
                <span className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4" />
                  Dashboard
                </span>
              </NavLink>
            </div>
          </div>
        )}
      </nav>

      <div className="border-t border-line p-3">
        <div className="rounded-card border border-line bg-raised/60 p-4 text-center">
          <p className="font-grotesk text-sm font-semibold text-ink">Compete with your friends</p>
          <p className="mt-1 text-xs text-muted">
            Create a private group, make predictions and see who really knows ball.
          </p>
          <Link
            href="/groups"
            onClick={onNavigate}
            className="mt-3 flex items-center justify-center gap-1.5 rounded-sm bg-accent py-2 text-xs font-semibold text-bg transition hover:opacity-90"
          >
            <Users className="h-3.5 w-3.5" /> Create a Group
          </Link>
        </div>
      </div>
    </div>
  )
}

export default function Sidebar({
  mobileOpen,
  onClose,
  username,
  isAdmin = false,
}: {
  mobileOpen: boolean
  onClose: () => void
  username: string | null
  isAdmin?: boolean
}) {
  return (
    <>
      {/* Desktop: persistent sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-line bg-panel sm:block">
        <SidebarContent username={username} isAdmin={isAdmin} />
      </aside>

      {/* Mobile: slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 sm:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={onClose} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-panel shadow-card-hover">
            <button
              onClick={onClose}
              aria-label="Close menu"
              className="absolute right-3 top-5 flex h-8 w-8 items-center justify-center rounded-sm text-muted hover:text-ink"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent username={username} isAdmin={isAdmin} onNavigate={onClose} />
          </aside>
        </div>
      )}
    </>
  )
}
