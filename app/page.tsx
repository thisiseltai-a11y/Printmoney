import Hero from '@/components/home/Hero'
import NextArenaCard from '@/components/home/NextArenaCard'
import LeaderboardPreview from '@/components/home/LeaderboardPreview'
import DailyPuzzle from '@/components/home/DailyPuzzle'
import TeamsPreview from '@/components/home/TeamsPreview'
import DiscordCard from '@/components/home/DiscordCard'
import { getCurrentPlayer } from '@/lib/session'
import { getArenaCardData } from '@/lib/arena'
import { getWeeklyLeaderboard } from '@/lib/results'

export default async function HomePage({
  searchParams,
}: {
  searchParams: { login_error?: string }
}) {
  const player = await getCurrentPlayer()
  const [arenaCard, weekly] = await Promise.all([getArenaCardData(), getWeeklyLeaderboard(5)])

  return (
    <div className="bg-bg">
      {searchParams.login_error && (
        <div className="border-b border-line bg-panel px-6 py-3 text-center text-sm font-semibold text-red-400">
          {searchParams.login_error}
        </div>
      )}
      <Hero player={player} />
      <NextArenaCard {...arenaCard} />
      <LeaderboardPreview player={player} weekly={weekly} />
      <DailyPuzzle />
      <TeamsPreview />
      <DiscordCard />
    </div>
  )
}
