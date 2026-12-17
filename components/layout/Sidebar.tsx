'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, Trophy, X } from 'lucide-react'

// Competitions on football-data.org's free tier that also appear in the
// reference dashboard's sidebar. Not exhaustive — once FOOTBALL_DATA_API_KEY
// is live, reconcile this list against a real getCompetitions() call.
const COMPETITIONS = [
  { code: 'PL', name: 'Premier League' },
  { code: 'CL', name: 'Champions League' },
  { code: 'PD', name: 'La Liga' },
  { code: 'SA', name: 'Serie A' },
  { code: 'BL1', name: 'Bundesliga' },
  { code: 'FL1', name: 'Ligue 1' },
]

function NavLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`block rounded-sm px-3 py-2 text-sm font-medium transition ${
        active ? 'bg-accent/15 text-accent' : 'text-muted hover:bg-raised hover:text-ink'
      }`}
    >
      {children}
    </Link>
  )
}

function SidebarContent() {
  const pathname = usePathname()
  return (
    <div className="flex h-full flex-col">
      <Link href="/" className="flex items-center gap-2 px-3 py-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-accent text-bg">
          <Trophy className="h-4 w-4" />
        </div>
        <span className="font-grotesk text-lg font-semibold text-ink">Matchday</span>
      </Link>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-6">
        <div>
          <NavLink href="/" active={pathname === '/'}>
            <span className="flex items-center gap-2">
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </span>
          </NavLink>
        </div>

        <div>
          <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-muted/70">Competitions</p>
          <div className="space-y-1">
            {COMPETITIONS.map((c) => (
              <NavLink key={c.code} href={`/leagues/${c.code}`} active={pathname === `/leagues/${c.code}`}>
                {c.name}
              </NavLink>
            ))}
          </div>
        </div>
      </nav>
    </div>
  )
}

export default function Sidebar({ mobileOpen, onClose }: { mobileOpen: boolean; onClose: () => void }) {
  return (
    <>
      {/* Desktop: persistent sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-line bg-panel sm:block">
        <SidebarContent />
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
            <SidebarContent />
          </aside>
        </div>
      )}
    </>
  )
}
