// Generic horizontal percentage bars for a prediction's options — 2-way
// (Yes/No, colored green/red) or 3-way (Home/Draw/Away, colored
// accent/muted/red). Always labeled with its real source so a community
// vote % is never mistaken for a calculated probability or a market price.
export interface BarOption {
  label: string
  pct: number
  isWinner?: boolean
}

const TWO_WAY_COLORS = ['bg-good', 'bg-critical']
const THREE_WAY_COLORS = ['bg-accent', 'bg-muted/40', 'bg-chartRed']

export default function PercentageBars({
  options,
  caption,
}: {
  options: BarOption[]
  caption: string
}) {
  const colors = options.length === 3 ? THREE_WAY_COLORS : TWO_WAY_COLORS

  return (
    <div className="w-full">
      <div className="flex h-6 w-full overflow-hidden rounded-sm text-[11px] font-semibold text-white">
        {options.map((opt, i) => (
          <div
            key={opt.label}
            className={`flex items-center justify-center ${colors[i % colors.length]} ${
              colors[i % colors.length] === 'bg-muted/40' ? 'text-ink' : ''
            }`}
            style={{ width: `${opt.pct}%` }}
          >
            {opt.pct >= 12 ? `${opt.pct}%` : ''}
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between gap-2 text-xs text-muted">
        {options.map((opt) => (
          <span key={opt.label} className={opt.isWinner ? 'font-semibold text-ink' : ''}>
            {opt.label}
          </span>
        ))}
      </div>
      <p className="mt-1 text-[11px] text-muted/70">{caption}</p>
    </div>
  )
}
