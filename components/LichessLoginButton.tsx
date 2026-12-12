import Link from 'next/link'
import type { Player } from '@/lib/session'

export default function LichessLoginButton({ player }: { player: Player | null }) {
  if (player) {
    return (
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <Link
          href="/profile"
          className="max-w-20 truncate text-xs font-medium text-ink hover:text-amber sm:max-w-none sm:text-sm"
        >
          {player.lichess_username}
        </Link>
        <form action="/api/auth/logout" method="post">
          <button
            type="submit"
            className="whitespace-nowrap rounded-sm border border-line px-2 py-1.5 text-xs font-medium text-ink transition hover:border-amber sm:px-3 sm:py-2 sm:text-sm"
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
      className="shrink-0 whitespace-nowrap rounded-sm border border-line px-2 py-1.5 text-xs font-medium text-ink transition hover:border-amber sm:px-3 sm:py-2 sm:text-sm"
    >
      <span className="sm:hidden">Log in</span>
      <span className="hidden sm:inline">Log in with Lichess</span>
    </a>
  )
}
