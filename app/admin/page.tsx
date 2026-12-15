import type { Metadata } from 'next'
import { getCurrentPlayer } from '@/lib/session'
import { isAdmin, getAdminArenas, getPlayerStats } from '@/lib/admin'
import AdminArenaRow from './AdminArenaRow'

export const metadata: Metadata = { title: 'Admin: Rokade' }

export default async function AdminPage() {
  const player = await getCurrentPlayer()

  if (!player) {
    return (
      <div className="mx-auto w-full max-w-sm px-6 py-20 text-center">
        <h1 className="font-grotesk text-3xl font-semibold tracking-tight text-ink">You&apos;re not logged in</h1>
        <a
          href="/api/auth/lichess/login?next=/admin"
          className="mt-6 inline-block rounded-sm bg-lime px-5 py-3 text-sm font-semibold text-bg transition hover:opacity-90"
        >
          Log in with Lichess
        </a>
      </div>
    )
  }

  if (!isAdmin(player.lichess_username)) {
    return (
      <div className="mx-auto w-full max-w-sm px-6 py-20 text-center">
        <h1 className="font-grotesk text-2xl font-semibold text-ink">Not authorized</h1>
        <p className="mt-2 text-sm text-muted">This page is restricted.</p>
      </div>
    )
  }

  const [arenas, playerStats] = await Promise.all([getAdminArenas(), getPlayerStats()])

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="font-grotesk text-3xl font-semibold text-ink">Admin</h1>

      <section className="mt-6">
        <h2 className="font-grotesk text-xl font-semibold text-ink">Players</h2>
        <p className="mt-1 text-sm text-muted">
          {playerStats.total} {playerStats.total === 1 ? 'person has' : 'people have'} logged in with Lichess, ever.
          This counts first-time logins, not who&apos;s active right now.
        </p>
        {playerStats.recent.length > 0 && (
          <div className="mt-3 overflow-hidden rounded-card border border-line">
            {playerStats.recent.map((p) => (
              <div
                key={p.username}
                className="flex items-center justify-between border-b border-line px-4 py-2.5 text-sm last:border-b-0"
              >
                <span className="font-medium text-ink">{p.username}</span>
                <span className="text-xs text-muted">
                  {new Date(p.joinedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="font-grotesk text-xl font-semibold text-ink">Prizes</h2>
        <p className="mt-1 text-sm text-muted">
          Mark a prize as paid once it&apos;s sent, or disqualify a winner (e.g. after a cheating report) to recompute
          the next eligible finisher.
        </p>

        {arenas.length === 0 ? (
          <p className="mt-6 text-sm text-muted">No finished arenas yet.</p>
        ) : (
          <div className="mt-6 overflow-hidden rounded-card border border-line">
            {arenas.map((arena) => (
              <AdminArenaRow key={arena.id} arena={arena} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
