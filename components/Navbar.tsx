import Link from 'next/link'
import Image from 'next/image'

export default function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 text-ink">
          <Image src="/rokade-mark.png" alt="Rokade" width={111} height={66} className="h-7 w-auto" priority />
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
