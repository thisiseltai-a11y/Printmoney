import type { Metadata } from 'next'
import LeaderboardTabs from './LeaderboardTabs'
import { getWeeklyLeaderboard, getSeasonLeaderboard } from '@/lib/results'

export const metadata: Metadata = { title: 'Leaderboard: Rokade' }

export default async function LeaderboardPage() {
  const [weekly, season] = await Promise.all([getWeeklyLeaderboard(), getSeasonLeaderboard()])

  return (
    <div className="mx-auto max-w-3xl bg-bg px-6 py-10">
      <h1 className="font-grotesk text-3xl font-semibold text-ink">Leaderboard</h1>
      <p className="mt-1 text-sm text-muted">
        Solo standings from finished arenas. Teams launch in Step 4.
      </p>
      <div className="mt-6">
        <LeaderboardTabs weekly={weekly} season={season} />
      </div>
    </div>
  )
}
