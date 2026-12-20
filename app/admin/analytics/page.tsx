import { cookies } from 'next/headers'
import { getSupabase, dbConfigured } from '@/lib/supabase'
import { INTERNAL_TRAFFIC_COOKIE } from '@/lib/admin'
import { setInternalTrafficCookie } from '@/app/admin/actions'
import {
  resolveRange,
  getAdminUserIds,
  getOverviewMetrics,
  getDailyVisitorSeries,
  bucketWeekly,
  bucketMonthly,
  getBreakdown,
  getConversionFunnel,
  getEngagementMetrics,
  getRegisteredUserActivity,
  type RangeKey,
} from '@/lib/adminAnalytics'
import VisitorChart from './VisitorChart'

export const dynamic = 'force-dynamic'

// The date internal-traffic tagging (is_admin/is_internal on
// analytics_events) shipped — every event before this can't be reliably
// classified either way, so every query below treats it as neither admin
// nor internal (included in every total) rather than silently dropping
// or reclassifying it. See lib/adminAnalytics.ts's top-of-file note.
const INTERNAL_TAGGING_SINCE = '2026-12-20'

const RANGE_PRESETS: { key: RangeKey; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: '90d', label: 'Last 90 days' },
  { key: 'all', label: 'All time' },
]

function fmtPct(value: number | null): string {
  if (value === null) return '—'
  return `${(value * 100).toFixed(1)}%`
}

function fmtDuration(seconds: number | null): string {
  if (seconds === null) return '—'
  if (seconds < 60) return `${Math.round(seconds)}s`
  return `${Math.floor(seconds / 60)}m ${Math.round(seconds % 60)}s`
}

function StatTile({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className="rounded-card border border-line bg-panel p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted/70">{label}</p>
      <p className={`mt-1 font-grotesk text-2xl font-semibold ${accent ? 'text-accent' : 'text-ink'}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted/70">{sub}</p>}
    </div>
  )
}

function BreakdownList({ title, rows }: { title: string; rows: { value: string; count: number }[] }) {
  return (
    <div className="rounded-card border border-line bg-panel p-4">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-xs text-muted">No data in this range yet.</p>
      ) : (
        <div className="mt-2 divide-y divide-line text-sm">
          {rows.map((r) => (
            <div key={r.value} className="flex items-center justify-between gap-3 py-1.5">
              <span className="min-w-0 truncate text-ink">{r.value}</span>
              <span className="shrink-0 text-muted">{r.count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default async function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: { range?: string; from?: string; to?: string; bucket?: string; internal?: string }
}) {
  const activeRange = (searchParams.range as RangeKey | undefined) ?? '30d'
  const range = resolveRange(activeRange, searchParams.from, searchParams.to)
  const bucket = searchParams.bucket === 'weekly' ? 'weekly' : searchParams.bucket === 'monthly' ? 'monthly' : 'daily'
  const includeInternal = searchParams.internal === '1'
  const deviceMarkedInternal = cookies().get(INTERNAL_TRAFFIC_COOKIE)?.value === '1'

  const adminUserIds = dbConfigured() ? await getAdminUserIds(getSupabase()) : []

  const [overview, dailySeries, referrers, utmSources, utmCampaigns, devices, countries, paths, funnel, engagement, users] =
    await Promise.all([
      getOverviewMetrics(range, adminUserIds, includeInternal),
      getDailyVisitorSeries(range, includeInternal),
      getBreakdown(range, 'referrer', includeInternal),
      getBreakdown(range, 'utm_source', includeInternal),
      getBreakdown(range, 'utm_campaign', includeInternal),
      getBreakdown(range, 'device', includeInternal),
      getBreakdown(range, 'country', includeInternal),
      getBreakdown(range, 'path', includeInternal),
      getConversionFunnel(range, adminUserIds, includeInternal),
      getEngagementMetrics(range, adminUserIds, includeInternal),
      getRegisteredUserActivity(adminUserIds, 50),
    ])

  const chartSeries = bucket === 'weekly' ? bucketWeekly(dailySeries) : bucket === 'monthly' ? bucketMonthly(dailySeries) : dailySeries
  const maxFunnel = Math.max(1, ...funnel.map((f) => f.count))

  const baseParams = (overrides: Record<string, string | undefined>) => {
    const params = new URLSearchParams()
    if (activeRange) params.set('range', activeRange)
    if (searchParams.from) params.set('from', searchParams.from)
    if (searchParams.to) params.set('to', searchParams.to)
    if (bucket !== 'daily') params.set('bucket', bucket)
    if (includeInternal) params.set('internal', '1')
    Object.entries(overrides).forEach(([k, v]) => {
      if (v === undefined) params.delete(k)
      else params.set(k, v)
    })
    return `/admin/analytics?${params.toString()}`
  }

  return (
    <div className="space-y-6">
      <div className="rounded-card border border-line bg-panel p-3 text-xs text-muted">
        Admin/internal tagging on visitor traffic started {new Date(INTERNAL_TAGGING_SINCE).toLocaleDateString()}. Events
        recorded before that date can&apos;t be reliably classified as internal or external, so they&apos;re always
        included in every total below regardless of the toggle — only events on or after that date can actually be
        excluded.
      </div>

      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {RANGE_PRESETS.map((p) => (
            <a
              key={p.key}
              href={baseParams({ range: p.key, from: undefined, to: undefined })}
              className={`rounded-sm border px-3 py-1.5 text-xs font-medium ${
                activeRange === p.key ? 'border-accent/50 bg-accent/10 text-accent' : 'border-line text-muted hover:text-ink'
              }`}
            >
              {p.label}
            </a>
          ))}
          <form action="/admin/analytics" className="flex items-center gap-2 text-xs">
            <input type="hidden" name="range" value="custom" />
            {includeInternal && <input type="hidden" name="internal" value="1" />}
            <input type="date" name="from" defaultValue={searchParams.from ?? ''} className="field-input py-1 text-xs" />
            <span className="text-muted">to</span>
            <input type="date" name="to" defaultValue={searchParams.to ?? ''} className="field-input py-1 text-xs" />
            <button
              type="submit"
              className={`rounded-sm border px-3 py-1.5 font-medium ${
                activeRange === 'custom' ? 'border-accent/50 bg-accent/10 text-accent' : 'border-line text-muted hover:text-ink'
              }`}
            >
              Custom
            </button>
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={baseParams({ internal: includeInternal ? undefined : '1' })}
            className={`rounded-sm border px-3 py-1.5 text-xs font-medium ${
              includeInternal ? 'border-accent/50 bg-accent/10 text-accent' : 'border-line text-muted hover:text-ink'
            }`}
          >
            {includeInternal ? 'Including internal traffic' : 'Excluding internal traffic'}
          </a>
          <form action={setInternalTrafficCookie}>
            <input type="hidden" name="enabled" value={deviceMarkedInternal ? 'false' : 'true'} />
            <input type="hidden" name="returnTo" value={baseParams({})} />
            <button
              type="submit"
              className={`rounded-sm border px-3 py-1.5 text-xs font-medium ${
                deviceMarkedInternal ? 'border-accent/50 bg-accent/10 text-accent' : 'border-line text-muted hover:text-ink'
              }`}
            >
              {deviceMarkedInternal ? 'This device is marked internal' : 'Mark this device internal'}
            </button>
          </form>
        </div>
      </section>

      <section>
        <h2 className="font-grotesk text-base font-semibold text-ink">Overview</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
          <StatTile label="Unique visitors" value={overview.uniqueVisitors.toLocaleString()} />
          <StatTile label="Total pageviews" value={overview.totalPageviews.toLocaleString()} />
          <StatTile label="Total sessions" value={overview.totalSessions.toLocaleString()} />
          <StatTile label="Active now" value={overview.activeNow.toLocaleString()} accent />
          <StatTile label="Total registered users" value={overview.totalRegisteredUsers.toLocaleString()} />
          <StatTile label="New registrations" value={overview.newRegistrations.toLocaleString()} />
          <StatTile label="Returning users" value={overview.returningUsers.toLocaleString()} />
          <StatTile label="Predictions submitted" value={overview.totalPredictions.toLocaleString()} />
          <StatTile
            label="Registration conversion"
            value={fmtPct(overview.registrationConversionRate)}
            sub={`${overview.newRegistrations.toLocaleString()} of ${overview.uniqueVisitors.toLocaleString()} visitors`}
          />
          <StatTile
            label="First prediction completion"
            value={fmtPct(overview.firstPredictionCompletionRate)}
            sub={`${overview.firstPredictionVoters.toLocaleString()} of ${overview.newRegistrations.toLocaleString()} new users`}
          />
          <StatTile label="Avg. active engagement / session" value={fmtDuration(overview.avgEngagedSecondsPerSession)} />
        </div>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <StatTile
            label={`D1 retention (${overview.retention.d1.cohortSize} eligible)`}
            value={fmtPct(overview.retention.d1.retainedPct)}
          />
          <StatTile
            label={`D7 retention (${overview.retention.d7.cohortSize} eligible)`}
            value={fmtPct(overview.retention.d7.retainedPct)}
          />
          <StatTile
            label={`D30 retention (${overview.retention.d30.cohortSize} eligible)`}
            value={fmtPct(overview.retention.d30.retainedPct)}
          />
        </div>
      </section>

      <section className="rounded-card border border-line bg-panel p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-grotesk text-base font-semibold text-ink">Traffic</h2>
          <div className="flex gap-1 text-xs">
            {(['daily', 'weekly', 'monthly'] as const).map((b) => (
              <a
                key={b}
                href={baseParams({ bucket: b === 'daily' ? undefined : b })}
                className={`rounded-sm border px-2 py-1 font-medium ${
                  bucket === b ? 'border-accent/50 bg-accent/10 text-accent' : 'border-line text-muted hover:text-ink'
                }`}
              >
                {b[0].toUpperCase() + b.slice(1)}
              </a>
            ))}
          </div>
        </div>
        <VisitorChart points={chartSeries} />
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <BreakdownList title="Referrers" rows={referrers} />
          <BreakdownList title="UTM source (incl. Facebook / Instagram)" rows={utmSources} />
          <BreakdownList title="UTM campaign" rows={utmCampaigns} />
          <BreakdownList title="Mobile vs. desktop" rows={devices} />
          <BreakdownList title="Country" rows={countries} />
          <BreakdownList title="Most visited pages" rows={paths} />
        </div>
      </section>

      <section className="rounded-card border border-line bg-panel p-5">
        <h2 className="font-grotesk text-base font-semibold text-ink">Product engagement</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile label="Predictions per active voter" value={engagement.predictionsPerUser?.toFixed(1) ?? '—'} />
          <StatTile label="Community participants" value={engagement.communityParticipants.toLocaleString()} />
          <StatTile label="Chat messages" value={engagement.chatMessageCount.toLocaleString()} />
          <StatTile label="Groups created" value={engagement.groupsCreated.toLocaleString()} />
          <StatTile label="Leaderboard page views" value={engagement.leaderboardViews.toLocaleString()} />
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <BreakdownList
            title="Most popular matches"
            rows={engagement.mostPopularMatches.map((m) => ({ value: m.title, count: m.votes }))}
          />
          <BreakdownList
            title="Most popular prediction categories"
            rows={engagement.mostPopularCategories.map((c) => ({ value: c.category, count: c.votes }))}
          />
        </div>
      </section>

      <section className="rounded-card border border-line bg-panel p-5">
        <h2 className="font-grotesk text-base font-semibold text-ink">Conversion funnel</h2>
        <div className="mt-3 space-y-2">
          {funnel.map((step) => (
            <div key={step.label} className="flex items-center gap-3 text-sm">
              <span className="w-48 shrink-0 text-muted">{step.label}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-raised">
                <div className="h-full rounded-full bg-accent" style={{ width: `${(step.count / maxFunnel) * 100}%` }} />
              </div>
              <span className="w-16 shrink-0 text-right font-medium text-ink">{step.count.toLocaleString()}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-card border border-line bg-panel p-5">
        <h2 className="font-grotesk text-base font-semibold text-ink">Registered users</h2>
        <p className="text-xs text-muted/70">Most recent 50 accounts (excluding admins) — not affected by the date range above.</p>
        {users.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">No registered users yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted/70">
                  <th className="pb-2">User</th>
                  <th className="pb-2">Registered</th>
                  <th className="pb-2">Last active</th>
                  <th className="pb-2">Predictions</th>
                  <th className="pb-2">Accuracy</th>
                  <th className="pb-2">Sessions</th>
                  <th className="pb-2">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((u) => (
                  <tr key={u.userId}>
                    <td className="py-2 text-ink">{u.username}</td>
                    <td className="py-2 text-muted">{new Date(u.registeredAt).toLocaleDateString()}</td>
                    <td className="py-2 text-muted">{u.lastActiveAt ? new Date(u.lastActiveAt).toLocaleDateString() : 'never'}</td>
                    <td className="py-2 text-ink">{u.totalPredictions}</td>
                    <td className="py-2 text-ink">{fmtPct(u.accuracyPct)}</td>
                    <td className="py-2 text-ink">{u.sessions}</td>
                    <td className="py-2 text-muted">{u.acquisitionSource ?? 'direct/unknown'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
