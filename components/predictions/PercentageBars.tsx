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
    <div className="w-full space-y-2">
      {options.map((opt, i) => (
        <div key={opt.label}>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className={opt.isWinner ? 'font-semibold text-ink' : 'text-ink'}>{opt.label}</span>
            <span className="shrink-0 font-semibold text-muted">{opt.pct}%</span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-raised">
            <div className={`h-full rounded-full ${colors[i % colors.length]}`} style={{ width: `${opt.pct}%` }} />
          </div>
        </div>
      ))}
      <p className="text-[11px] text-muted/70">{caption}</p>
    </div>
  )
}
