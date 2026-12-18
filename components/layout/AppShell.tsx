'use client'

import { useState } from 'react'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import BottomNav from './BottomNav'
import Footer from '@/components/Footer'

export default function AppShell({
  userEmail,
  username,
  season,
  isAdmin = false,
  children,
}: {
  userEmail: string | null
  username: string | null
  season: number
  isAdmin?: boolean
  children: React.ReactNode
}) {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="flex min-h-screen">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} username={username} isAdmin={isAdmin} />
      <div className="flex min-h-screen min-w-0 flex-1 flex-col pb-16 sm:pb-0">
        <Topbar userEmail={userEmail} username={username} season={season} onMenuClick={() => setMobileOpen(true)} />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
      <BottomNav username={username} />
    </div>
  )
}
