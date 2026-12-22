import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/admin'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Admin: ${SITE_NAME}` }

const TABS = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/requests', label: 'Requests' },
  { href: '/admin/businesses', label: 'Businesses' },
  { href: '/admin/pricing', label: 'Pricing' },
  { href: '/admin/analytics', label: 'Analytics' },
  { href: '/admin/audit', label: 'Audit log' },
]

// Server-side authorization gate for every /admin route — re-checked on
// every request (never cached, never trusted from a client flag).
// Unauthorized visitors are bounced to the homepage, not shown a 403 that
// would confirm /admin exists.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin()
  if (!admin) redirect('/')

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      {/* Sticky, button-styled (not just a small text link) so it's always
          reachable without scrolling back up — reported as "can't exit the
          admin page" on mobile when this was just an inline text link that
          could scroll out of view above a long dashboard. */}
      <div className="sticky top-0 z-10 -mx-4 bg-bg px-4 py-2 sm:-mx-6 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1 rounded-sm border border-line bg-panel px-3 py-1.5 text-sm font-medium text-ink hover:border-accent/50"
        >
          ← Back to {SITE_NAME}
        </Link>
      </div>
      <h1 className="mt-3 font-grotesk text-2xl font-semibold text-ink">Admin</h1>
      <p className="mt-1 text-sm text-muted">Marketplace oversight — signed in as {admin.email}.</p>

      <div className="mt-4 flex gap-2 overflow-x-auto border-b border-line pb-px">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="shrink-0 rounded-t-sm border border-b-0 border-transparent px-3 py-2 text-sm font-medium text-muted hover:border-line hover:text-ink"
          >
            {t.label}
          </Link>
        ))}
      </div>

      <div className="mt-6">{children}</div>
    </div>
  )
}
