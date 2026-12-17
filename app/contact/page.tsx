import type { Metadata } from 'next'
import { Mail } from 'lucide-react'

export const metadata: Metadata = { title: 'Contact: SharpEdge' }

export default function ContactPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-muted">
      <h1 className="font-grotesk text-3xl font-semibold text-ink">Contact</h1>
      <p className="mt-3 text-sm">Questions, feedback, or a data issue to report? Reach out below.</p>

      <div className="mt-8 space-y-4">
        <a
          href="mailto:hello@rokadechess.com"
          className="flex items-center gap-3 rounded-card border border-line bg-panel p-4 transition hover:border-accent"
        >
          <Mail className="h-5 w-5 shrink-0 text-accent" />
          <div>
            <p className="font-medium text-ink">Email</p>
            <p className="text-sm">hello@rokadechess.com</p>
          </div>
        </a>
      </div>
    </main>
  )
}
