import Link from 'next/link'
import { Crown } from 'lucide-react'

export default function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 text-ink">
          <Crown className="h-5 w-5 text-amber" strokeWidth={2.25} />
          <span className="font-grotesk text-lg font-semibold tracking-tight">Rokade</span>
        </Link>
        <Link
          href="#waitlist"
          className="rounded-sm bg-amber px-4 py-2 text-sm font-semibold text-bg transition hover:opacity-90"
        >
          Join the list
        </Link>
      </div>
    </header>
  )
}
