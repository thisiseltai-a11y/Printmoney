import type { Metadata } from 'next'
import { SITE_NAME } from '@/config/site'
import { getFunnelMetrics, getZipMarketBreakdown } from '@/lib/adminMarketplace'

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
  const [funnel, zipMarkets] = await Promise.all([getFunnelMetrics(30), getZipMarketBreakdown()])
  const thinMarkets = zipMarkets.filter((m) => m.thin)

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
          <Stat label="Total registrations" value={funnel.registrations} />
          <Stat label="Consumer registrations" value={funnel.consumerRegistrations} note="approx.: total minus businesses" />
          <Stat label="Requests published" value={funnel.requestsPublished} />
          <Stat label="Businesses registered" value={funnel.businessesRegistered} />
          <Stat label="Conversations started" value={funnel.conversationsStarted} />
          <Stat label="Business-initiated" value={funnel.businessInitiatedConversations} note="of conversations started" />
          <Stat label="Customers acquired" value={funnel.customersAcquiredSelfReported} note="self-reported, not confirmed" />
          <Stat label="Active complimentary grants" value={funnel.complimentaryGrantsActive} />
        </div>
      </div>

      <div>
        <h2 className="font-grotesk text-lg font-semibold text-ink">Marketplace health</h2>
        <p className="mt-1 text-xs text-muted/80">
          Current snapshot (not time-windowed) plus last-30-day activity.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Active requests" value={funnel.activeRequests} />
          <Stat label="Completed requests" value={funnel.completedRequests} note="last 30 days" />
          <Stat label="Consumer response rate" value={funnel.consumerResponseRate} note="% of requests with ≥1 reply, last 30 days" />
          <Stat label="Business profile completion" value={funnel.businessProfileCompletionRate} note="% with logo+description+categories+ZIP" />
          <Stat label="Opportunity feed views" value={funnel.opportunityFeedViews} note="last 30 days" />
          <Stat label="Subscription upgrades" value={funnel.subscriptionUpgrades} note="active, paid (non-comp)" />
          <Stat label="MRR" value={Math.round(funnel.mrrCents / 100)} note="$, active paid subscriptions" />
        </div>
      </div>

      {zipMarkets.length > 0 && (
        <div>
          <h2 className="font-grotesk text-lg font-semibold text-ink">Markets by ZIP</h2>
          <p className="mt-1 text-xs text-muted/80">
            {thinMarkets.length > 0
              ? `${thinMarkets.length} market${thinMarkets.length === 1 ? '' : 's'} thin on one side (no active requests or no businesses).`
              : 'No thin markets right now.'}
          </p>
          <div className="mt-3 overflow-x-auto rounded-card border border-line bg-white">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wide text-muted/70">
                  <th className="px-4 py-2 font-medium">ZIP</th>
                  <th className="px-4 py-2 font-medium">Active requests</th>
                  <th className="px-4 py-2 font-medium">Businesses</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {zipMarkets.slice(0, 20).map((m) => (
                  <tr key={m.zip} className="border-b border-line last:border-0">
                    <td className="px-4 py-2 text-ink">{m.zip}</td>
                    <td className="px-4 py-2 text-muted">{m.activeRequests}</td>
                    <td className="px-4 py-2 text-muted">{m.activeBusinesses}</td>
                    <td className="px-4 py-2">
                      {m.thin ? (
                        <span className="rounded-full bg-red-400/10 px-2 py-0.5 text-xs font-medium text-critical">Thin</span>
                      ) : (
                        <span className="rounded-full bg-accentSoft px-2 py-0.5 text-xs font-medium text-accent">Balanced</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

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
          (including marketing-attribution breakdowns by referrer/UTM/device) and the{' '}
          <a href="/admin/audit" className="text-accent underline">
            audit log
          </a>{' '}
          cover the rest.
        </p>
      </div>
    </div>
  )
}
