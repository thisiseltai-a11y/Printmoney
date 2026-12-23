import Link from 'next/link'
import { SITE_NAME, BRAND_TAGLINE_SECONDARY } from '@/config/site'
import Logo from '@/components/brand/Logo'

export default function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto max-w-6xl px-6 py-8 text-sm text-muted">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Logo size={24} />
          <span className="hidden text-xs text-muted sm:block">{BRAND_TAGLINE_SECONDARY}</span>
        </div>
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
