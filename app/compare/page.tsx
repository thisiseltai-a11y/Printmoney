import type { Metadata } from 'next'
import DataGapNotice from '@/components/DataGapNotice'

export const metadata: Metadata = { title: 'Player Comparison: SharpEdge' }

export default function ComparePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Player Comparison</h1>
      <div className="mt-6">
        <DataGapNotice
          title="Radar comparisons need per-player stats we don't have yet"
          body="football-data.org's free tier gives a player's name and position, not the shots, passes, duels, or save data a radar chart needs. Rather than show invented numbers for real players, this is paused until there's a real stats source — see the open data-plan decision for this."
        />
      </div>
    </div>
  )
}
