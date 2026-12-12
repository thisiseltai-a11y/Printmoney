import Link from 'next/link'
import Image from 'next/image'
import { getCurrentPlayer } from '@/lib/session'
import LichessLoginButton from './LichessLoginButton'

export default async function Navbar() {
  const player = await getCurrentPlayer()

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 text-ink">
          <Image src="/rokade-mark.png" alt="Rokade" width={111} height={66} className="h-7 w-auto" priority />
          <span className="font-grotesk text-lg font-semibold tracking-tight">Rokade</span>
        </Link>
        <div className="flex items-center gap-2 sm:gap-3">
          <LichessLoginButton player={player} />
          <Link
            href="#waitlist"
            className="shrink-0 whitespace-nowrap rounded-sm bg-amber px-2.5 py-1.5 text-xs font-semibold text-bg transition hover:opacity-90 sm:px-4 sm:py-2 sm:text-sm"
          >
            Join the list
          </Link>
        </div>
      </div>
    </header>
  )
}
