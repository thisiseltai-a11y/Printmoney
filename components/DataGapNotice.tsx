import { FlaskConical } from 'lucide-react'

export default function DataGapNotice({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-3 rounded-card border border-line bg-panel px-6 py-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
        <FlaskConical className="h-6 w-6 text-accent" />
      </div>
      <h2 className="font-grotesk text-lg font-semibold text-ink">{title}</h2>
      <p className="text-sm text-muted">{body}</p>
    </div>
  )
}
