import { PlugZap } from 'lucide-react'

export default function ConnectDataNotice() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-3 rounded-card border border-line bg-panel px-6 py-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
        <PlugZap className="h-6 w-6 text-accent" />
      </div>
      <h2 className="font-grotesk text-lg font-semibold text-ink">Live data isn&apos;t connected yet</h2>
      <p className="text-sm text-muted">
        Set a free <code className="rounded bg-raised px-1.5 py-0.5 text-xs text-ink">FOOTBALL_DATA_API_KEY</code>{' '}
        (register at football-data.org) in the project&apos;s environment variables to turn on scores, standings and
        fixtures.
      </p>
    </div>
  )
}
