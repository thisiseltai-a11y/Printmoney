import type { Metadata } from 'next'
import LeaderboardTabs from './LeaderboardTabs'

export const metadata: Metadata = { title: 'Leaderboard: Rokade' }

export default function LeaderboardPage() {
  return (
    <div className="mx-auto max-w-3xl bg-bg px-6 py-10">
      <h1 className="font-grotesk text-3xl font-semibold text-ink">Leaderboard</h1>
      <p className="mt-1 text-sm text-muted">Sample standings — real points land once the weekly arena job ships.</p>
      <div className="mt-6">
        <LeaderboardTabs />
      </div>
    </div>
  )
}
