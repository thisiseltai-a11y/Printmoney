import Link from 'next/link'
import { SITE_NAME } from '@/config/site'

export default function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto max-w-6xl px-6 py-8 text-sm text-muted">
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <p>© {new Date().getFullYear()} {SITE_NAME}. All rights reserved.</p>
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
            <Link href="/community-guidelines" className="transition hover:text-ink">
              Community guidelines
            </Link>
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-muted/70 sm:text-left">
          {SITE_NAME} connects consumers with local service businesses — we
          are not a cleaning company ourselves, we don&apos;t guarantee a
          quote or booking, and we don&apos;t perform background checks on
          listed businesses. Always verify credentials directly.
        </p>
      </div>
    </footer>
  )
}
