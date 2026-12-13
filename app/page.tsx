import Hero from '@/components/home/Hero'
import NextArenaCard from '@/components/home/NextArenaCard'
import LeaderboardPreview from '@/components/home/LeaderboardPreview'
import DailyPuzzle from '@/components/home/DailyPuzzle'
import TeamsPreview from '@/components/home/TeamsPreview'
import DiscordCard from '@/components/home/DiscordCard'
import { getCurrentPlayer } from '@/lib/session'

export default async function HomePage() {
  const player = await getCurrentPlayer()

  return (
    <div className="bg-bg">
      <Hero player={player} />
      <NextArenaCard />
      <LeaderboardPreview player={player} />
      <DailyPuzzle />
      <TeamsPreview />
      <DiscordCard />
    </div>
  )
}
