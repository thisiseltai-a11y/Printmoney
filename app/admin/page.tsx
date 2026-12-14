import type { Metadata } from 'next'
import { getCurrentPlayer } from '@/lib/session'
import { isAdmin, getAdminArenas } from '@/lib/admin'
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

  const arenas = await getAdminArenas()

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="font-grotesk text-3xl font-semibold text-ink">Admin: prizes</h1>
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
    </div>
  )
}
