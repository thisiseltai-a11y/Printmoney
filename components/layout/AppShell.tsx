'use client'

import { useEffect, useState } from 'react'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import BottomNav from './BottomNav'
import Footer from '@/components/Footer'

export default function AppShell({
  userEmail,
  username,
  isAdmin = false,
  isBusiness = false,
  children,
}: {
  userEmail: string | null
  username: string | null
  isAdmin?: boolean
  isBusiness?: boolean
  children: React.ReactNode
}) {
  const [mobileOpen, setMobileOpen] = useState(false)
  // Server props above can come from a statically-cached page, so they're a
  // fast-but-possibly-stale initial value (e.g. showing email because the
  // snapshot predates the viewer picking a username, or registering a
  // business). Self-correct once on mount from an always-fresh source.
  const [identity, setIdentity] = useState({ userEmail, username, isBusiness })

  useEffect(() => {
    let cancelled = false
    fetch('/api/me')
      .then((res) => res.json())
      .then((data: { email: string | null; username: string | null; isBusiness: boolean }) => {
        if (!cancelled) setIdentity({ userEmail: data.email, username: data.username, isBusiness: data.isBusiness })
      })
      .catch(() => {
        // Keep the server-provided value — a failed refresh isn't worth
        // showing an error for.
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="flex min-h-screen">
      <Sidebar
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        username={identity.username}
        isAdmin={isAdmin}
        isBusiness={identity.isBusiness}
      />
      <div className="flex min-h-screen min-w-0 flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] sm:pb-0">
        <Topbar
          userEmail={identity.userEmail}
          username={identity.username}
          isBusiness={identity.isBusiness}
          onMenuClick={() => setMobileOpen(true)}
        />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
      <BottomNav username={identity.username} isBusiness={identity.isBusiness} />
    </div>
  )
}
