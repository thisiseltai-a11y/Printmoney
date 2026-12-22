'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Home,
  Search,
  PlusCircle,
  ClipboardList,
  MessagesSquare,
  Settings,
  X,
  LayoutDashboard,
  Briefcase,
  Bookmark,
  ShieldCheck,
  LifeBuoy,
} from 'lucide-react'
import { SITE_NAME } from '@/config/site'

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
        active ? 'bg-accentSoft text-accent' : 'text-muted hover:bg-panel hover:text-ink'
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
  isBusiness,
  onNavigate,
}: {
  username: string | null
  isAdmin: boolean
  isBusiness: boolean
  onNavigate?: () => void
}) {
  const pathname = usePathname()

  const consumerItems = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/cleaners', label: 'Find cleaners', icon: Search },
    { href: '/post-request', label: 'Post a request', icon: PlusCircle },
    { href: '/for-businesses', label: 'For businesses', icon: Briefcase },
  ]
  const businessItems = [
    { href: '/opportunities', label: 'Opportunities', icon: Briefcase },
    { href: '/saved', label: 'Saved', icon: Bookmark },
    { href: '/business/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  ]

  return (
    <div className="flex h-full flex-col">
      <Link href="/" onClick={onNavigate} className="flex items-center gap-2 px-4 py-5">
        <span className="font-grotesk text-lg font-semibold text-ink">{SITE_NAME}</span>
      </Link>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-6">
        <div className="space-y-1">
          {(isBusiness ? businessItems : consumerItems).map(({ href, label, icon: Icon }) => (
            <NavLink key={href} href={href} active={pathname === href} onNavigate={onNavigate}>
              <span className="flex items-center gap-2">
                <Icon className="h-4 w-4" />
                {label}
              </span>
            </NavLink>
          ))}
        </div>

        {username && (
          <div>
            <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-muted/70">You</p>
            <div className="space-y-1">
              {!isBusiness && (
                <NavLink href="/my-requests" active={pathname === '/my-requests'} onNavigate={onNavigate}>
                  <span className="flex items-center gap-2">
                    <ClipboardList className="h-4 w-4" />
                    My requests
                  </span>
                </NavLink>
              )}
              <NavLink href="/messages" active={pathname === '/messages' || pathname.startsWith('/messages/')} onNavigate={onNavigate}>
                <span className="flex items-center gap-2">
                  <MessagesSquare className="h-4 w-4" />
                  Messages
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
                <LifeBuoy className="h-4 w-4" />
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
        {isBusiness ? (
          <div className="rounded-card border border-line bg-panel p-4 text-center">
            <p className="font-grotesk text-sm font-semibold text-ink">Need cleaning done yourself?</p>
            <p className="mt-1 text-xs text-muted">You can post a customer request too — one account, both roles.</p>
            <Link
              href="/post-request"
              onClick={onNavigate}
              className="mt-3 flex items-center justify-center gap-1.5 rounded-sm bg-accent py-2 text-xs font-semibold text-white transition hover:opacity-90"
            >
              <PlusCircle className="h-3.5 w-3.5" /> Post a request
            </Link>
          </div>
        ) : (
          <div className="rounded-card border border-line bg-panel p-4 text-center">
            <p className="font-grotesk text-sm font-semibold text-ink">Run a cleaning business?</p>
            <p className="mt-1 text-xs text-muted">Browse real customer requests near you — free to start.</p>
            <Link
              href="/for-businesses"
              onClick={onNavigate}
              className="mt-3 flex items-center justify-center gap-1.5 rounded-sm bg-accent py-2 text-xs font-semibold text-white transition hover:opacity-90"
            >
              <Briefcase className="h-3.5 w-3.5" /> Get started free
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}

export default function Sidebar({
  mobileOpen,
  onClose,
  username,
  isAdmin = false,
  isBusiness = false,
}: {
  mobileOpen: boolean
  onClose: () => void
  username: string | null
  isAdmin?: boolean
  isBusiness?: boolean
}) {
  return (
    <>
      {/* Desktop: persistent sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-line bg-white sm:block">
        <SidebarContent username={username} isAdmin={isAdmin} isBusiness={isBusiness} />
      </aside>

      {/* Mobile: slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 sm:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={onClose} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-card-hover">
            <button
              onClick={onClose}
              aria-label="Close menu"
              className="absolute right-3 top-5 flex h-8 w-8 items-center justify-center rounded-sm text-muted hover:text-ink"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent username={username} isAdmin={isAdmin} isBusiness={isBusiness} onNavigate={onClose} />
          </aside>
        </div>
      )}
    </>
  )
}
