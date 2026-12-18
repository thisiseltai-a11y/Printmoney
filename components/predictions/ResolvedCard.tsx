import Image from 'next/image'
import Link from 'next/link'
import type { PredictionRow, PredictionParticipation } from '@/lib/predictions'

// A resolved match/debate prediction on Discover's "Recently Resolved"
// rail — shows the real outcome (the winning option's label) and the real
// share of voters who picked it, computed from actual tallies. Never a
// fabricated "accuracy" figure.
export default function ResolvedCard({
  prediction,
  participation,
  crest,
  href,
}: {
  prediction: PredictionRow
  participation: PredictionParticipation
  crest: string | null
  href: string
}) {
  const winner = prediction.options.find((o) => o.id === prediction.resolvedOptionId)
  const winnerVotes = winner ? participation.tallies.find((t) => t.optionId === winner.id)?.votes ?? 0 : 0
  const correctPct = participation.totalVotes > 0 ? Math.round((winnerVotes / participation.totalVotes) * 100) : null
  const resultColor =
    winner?.label === 'No' ? 'bg-critical/15 text-critical' : winner?.label === 'Yes' ? 'bg-good/15 text-good' : 'bg-accent/15 text-accent'

  return (
    <div className="rounded-card border border-line bg-panel p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-good/15 px-2.5 py-1 text-[11px] font-semibold text-good">
          ✓ Resolved
        </span>
      </div>

      {crest && (
        <div className="mb-3 flex justify-center">
          <Image src={crest} alt="" width={48} height={48} className="h-11 w-11 object-contain" unoptimized />
        </div>
      )}

      <Link href={href} className="block text-sm font-semibold text-ink hover:text-accent">
        {prediction.title}
      </Link>

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className={`rounded-sm px-2.5 py-1 text-xs font-semibold ${resultColor}`}>
          Result: {winner?.label ?? 'Voided'}
        </span>
        {correctPct !== null && (
          <span className="text-xs font-semibold text-good">✓ Correct: {correctPct}%</span>
        )}
      </div>
    </div>
  )
}
