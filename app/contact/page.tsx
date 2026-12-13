import type { Metadata } from 'next'
import { MessagesSquare, Mail } from 'lucide-react'
import { DISCORD_INVITE_URL } from '@/config/site'

export const metadata: Metadata = { title: 'Contact: Rokade' }

export default function ContactPage() {
  return (
    <div className="bg-bg">
      <main className="mx-auto max-w-2xl px-6 py-16 text-muted">
        <h1 className="font-grotesk text-3xl font-semibold text-ink">Contact</h1>
        <p className="mt-3 rounded-sm border border-lime/30 bg-lime/10 px-4 py-2 text-sm text-lime">
          Placeholder content — edit before launch.
        </p>

        <div className="mt-8 space-y-4">
          <a
            href="mailto:hello@rokadechess.com"
            className="flex items-center gap-3 rounded-card border border-line bg-panel p-4 transition hover:border-lime"
          >
            <Mail className="h-5 w-5 shrink-0 text-lime" />
            <div>
              <p className="font-medium text-ink">Email</p>
              <p className="text-sm">hello@rokadechess.com</p>
            </div>
          </a>
          <a
            href={DISCORD_INVITE_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-card border border-line bg-panel p-4 transition hover:border-lime"
          >
            <MessagesSquare className="h-5 w-5 shrink-0 text-lime" />
            <div>
              <p className="font-medium text-ink">Discord</p>
              <p className="text-sm">Fastest way to reach the team and other players</p>
            </div>
          </a>
        </div>
      </main>
    </div>
  )
}
