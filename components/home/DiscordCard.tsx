import { MessagesSquare } from 'lucide-react'
import { DISCORD_INVITE_URL } from '@/config/site'

export default function DiscordCard() {
  return (
    <section className="mx-auto max-w-3xl px-6 py-10">
      <div className="flex flex-col items-center gap-4 rounded-card border border-line bg-panel p-6 text-center sm:flex-row sm:justify-between sm:text-left">
        <div className="flex items-center gap-3">
          <MessagesSquare className="h-6 w-6 shrink-0 text-lime" />
          <p className="font-grotesk text-lg font-semibold text-ink">Join the Rokade Discord</p>
        </div>
        <a
          href={DISCORD_INVITE_URL}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 rounded-sm bg-lime px-5 py-2.5 text-sm font-semibold text-bg transition hover:opacity-90"
        >
          Join Discord
        </a>
      </div>
    </section>
  )
}
