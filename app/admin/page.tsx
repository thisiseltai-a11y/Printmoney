import type { Metadata } from 'next'
import { SITE_NAME } from '@/config/site'
import { getFunnelMetrics } from '@/lib/adminMarketplace'

export const metadata: Metadata = { title: `Admin overview: ${SITE_NAME}` }
export const dynamic = 'force-dynamic'

function Stat({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="rounded-card border border-line bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted/70">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-ink">{value.toLocaleString()}</p>
      {note && <p className="mt-1 text-xs text-muted/70">{note}</p>}
    </div>
  )
}

export default async function AdminOverviewPage() {
  const funnel = await getFunnelMetrics(30)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-grotesk text-lg font-semibold text-ink">Acquisition funnel — last 30 days</h2>
        <p className="mt-1 text-xs text-muted/80">
          Every number below is a direct count, except &quot;customers acquired,&quot; which is self-reported by
          businesses (there is no automatic signal for a real-world booking) and labeled as such.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Visitors" value={funnel.visitors} />
          <Stat label="Registrations" value={funnel.registrations} />
          <Stat label="Requests published" value={funnel.requestsPublished} />
          <Stat label="Businesses registered" value={funnel.businessesRegistered} />
          <Stat label="Conversations started" value={funnel.conversationsStarted} />
          <Stat label="Business-initiated" value={funnel.businessInitiatedConversations} note="of conversations started" />
          <Stat label="Customers acquired" value={funnel.customersAcquiredSelfReported} note="self-reported, not confirmed" />
          <Stat label="Active complimentary grants" value={funnel.complimentaryGrantsActive} />
        </div>
      </div>

      <div className="rounded-card border border-line bg-panel p-6">
        <p className="text-sm text-muted">
          <a href="/admin/requests" className="text-accent underline">
            Requests
          </a>
          ,{' '}
          <a href="/admin/businesses" className="text-accent underline">
            Businesses
          </a>
          , and{' '}
          <a href="/admin/pricing" className="text-accent underline">
            Pricing
          </a>{' '}
          manage the marketplace directly.{' '}
          <a href="/admin/analytics" className="text-accent underline">
            Visitor analytics
          </a>{' '}
          and the{' '}
          <a href="/admin/audit" className="text-accent underline">
            audit log
          </a>{' '}
          cover the rest.
        </p>
      </div>
    </div>
  )
}
