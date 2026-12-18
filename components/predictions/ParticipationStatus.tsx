import PercentageBars, { type BarOption } from './PercentageBars'

export const MIN_VOTES_FOR_PERCENTAGES = 5

// Shared low/zero-participation messaging for every prediction card —
// concise on purpose (never a long explanatory sentence), and never
// fabricates a vote count. Below the percentage threshold it still shows
// the real count, just without a misleadingly precise split.
export default function ParticipationStatus({ totalVotes, options }: { totalVotes: number; options: BarOption[] }) {
  if (totalVotes === 0) {
    return (
      <p className="rounded-sm border border-line bg-raised px-3 py-2 text-xs text-muted">
        Be the first to make a prediction.
      </p>
    )
  }
  if (totalVotes < MIN_VOTES_FOR_PERCENTAGES) {
    return (
      <p className="text-xs text-muted">
        {totalVotes} {totalVotes === 1 ? 'prediction' : 'predictions'} · Be among the first.
      </p>
    )
  }
  return (
    <PercentageBars
      options={options}
      caption={`${totalVotes} community ${totalVotes === 1 ? 'prediction' : 'predictions'} — not betting odds`}
    />
  )
}
