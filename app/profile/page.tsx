import type { Metadata } from 'next'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { getCurrentPlayer } from '@/lib/session'

export const metadata: Metadata = {
  title: 'Your profile: Rokade',
}

export default async function ProfilePage() {
  const player = await getCurrentPlayer()

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <Navbar />
      <main className="mx-auto w-full max-w-sm flex-1 px-6 py-20 text-center">
        {player ? (
          <>
            <p className="text-sm text-muted">Logged in as</p>
            <h1 className="mt-1 font-grotesk text-3xl font-semibold tracking-tight text-ink">
              {player.lichess_username}
            </h1>
            <p className="mt-4 text-sm text-muted">
              Your Rokade account is linked to this Lichess account. Tournaments, leaderboards and teams are
              coming soon.
            </p>
          </>
        ) : (
          <>
            <h1 className="font-grotesk text-3xl font-semibold tracking-tight text-ink">You&apos;re not logged in</h1>
            <a
              href="/api/auth/lichess/login?next=/profile"
              className="mt-6 inline-block rounded-sm bg-amber px-5 py-3 text-sm font-semibold text-bg transition hover:opacity-90"
            >
              Log in with Lichess
            </a>
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}
