'use client'

import { useState } from 'react'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import Footer from '@/components/Footer'

export default function AppShell({
  userEmail,
  season,
  children,
}: {
  userEmail: string | null
  season: number
  children: React.ReactNode
}) {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="flex min-h-screen">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex min-h-screen flex-1 flex-col">
        <Topbar userEmail={userEmail} season={season} onMenuClick={() => setMobileOpen(true)} />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
    </div>
  )
}
