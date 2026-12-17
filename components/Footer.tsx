import Link from 'next/link'

export default function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto max-w-6xl px-6 py-8 text-sm text-muted">
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <p>© {new Date().getFullYear()} SharpEdge. All rights reserved.</p>
          <div className="flex gap-6">
            <Link href="/contact" className="transition hover:text-ink">
              Contact
            </Link>
            <Link href="/terms" className="transition hover:text-ink">
              Terms
            </Link>
            <Link href="/privacy" className="transition hover:text-ink">
              Privacy
            </Link>
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-muted/70 sm:text-left">
          Match data provided by football-data.org. SharpEdge is an
          independent project and is not affiliated with any league, club,
          or broadcaster.
        </p>
      </div>
    </footer>
  )
}
