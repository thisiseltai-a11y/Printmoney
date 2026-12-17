import { Star } from 'lucide-react'
import { toggleWatchlist } from '@/app/watchlist/actions'

export default function WatchlistButton({
  teamId,
  teamName,
  teamCrest,
  initialWatched,
}: {
  teamId: number
  teamName: string
  teamCrest: string | null
  initialWatched: boolean
}) {
  return (
    <form action={toggleWatchlist}>
      <input type="hidden" name="teamId" value={teamId} />
      <input type="hidden" name="teamName" value={teamName} />
      {teamCrest && <input type="hidden" name="teamCrest" value={teamCrest} />}
      <input type="hidden" name="action" value={initialWatched ? 'remove' : 'add'} />
      <button
        type="submit"
        className={`flex items-center gap-2 rounded-sm border px-3 py-2 text-sm font-medium transition ${
          initialWatched
            ? 'border-accent/50 bg-accent/10 text-accent'
            : 'border-line text-ink hover:border-accent/50'
        }`}
      >
        <Star className="h-4 w-4" fill={initialWatched ? 'currentColor' : 'none'} />
        {initialWatched ? 'Watching' : 'Add to watchlist'}
      </button>
    </form>
  )
}
