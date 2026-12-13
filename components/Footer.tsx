import Link from 'next/link'
import Image from 'next/image'

export default function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto max-w-6xl px-6 py-8 text-sm text-muted">
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-2">
            <Image src="/rokade-mark.png" alt="" width={84} height={50} className="h-5 w-auto opacity-70" />
            <p>© {new Date().getFullYear()} Rokade. All rights reserved.</p>
          </div>
          <div className="flex gap-6">
            <Link href="/rules" className="transition hover:text-ink">
              Rules
            </Link>
            <Link href="/prize-terms" className="transition hover:text-ink">
              Prize terms
            </Link>
            <Link href="/contact" className="transition hover:text-ink">
              Contact
            </Link>
          </div>
        </div>
        <p className="mt-4 text-center text-xs font-medium text-ink/80 sm:text-left">
          Free to enter. 18+. Prize rules apply.
        </p>
        <p className="mt-2 text-center text-xs text-muted/70 sm:text-left">
          Rokade is an independent, working brand and is not affiliated with Chess.com, ChessUp, ChessBar, Lichess, or
          any other chess platform, brand, or venue.
        </p>
        <div className="mt-3 flex justify-center gap-4 text-xs text-muted/70 sm:justify-start">
          <Link href="/terms" className="transition hover:text-ink">
            Terms
          </Link>
          <Link href="/privacy" className="transition hover:text-ink">
            Privacy
          </Link>
        </div>
      </div>
    </footer>
  )
}
