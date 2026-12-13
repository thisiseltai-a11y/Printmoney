import Link from 'next/link'
import type { Player } from '@/lib/session'
import Avatar from './Avatar'

export default function LichessLoginButton({ player }: { player: Player | null }) {
  if (player) {
    return (
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <Link href="/profile" className="flex items-center gap-2 text-ink hover:text-lime">
          <Avatar username={player.lichess_username} size={28} />
          <span className="hidden max-w-28 truncate text-sm font-medium sm:inline">{player.lichess_username}</span>
        </Link>
        <form action="/api/auth/logout" method="post">
          <button
            type="submit"
            className="whitespace-nowrap rounded-sm border border-line px-2 py-1.5 text-xs font-medium text-ink transition hover:border-lime sm:px-3 sm:py-2 sm:text-sm"
          >
            Log out
          </button>
        </form>
      </div>
    )
  }

  return (
    <a
      href="/api/auth/lichess/login"
      className="shrink-0 whitespace-nowrap rounded-sm bg-lime px-2.5 py-1.5 text-xs font-semibold text-bg transition hover:opacity-90 sm:px-4 sm:py-2 sm:text-sm"
    >
      <span className="sm:hidden">Log in</span>
      <span className="hidden sm:inline">Log in with Lichess</span>
    </a>
  )
}
