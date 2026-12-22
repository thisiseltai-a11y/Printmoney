import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Bookmark, MapPin, Users } from 'lucide-react'
import { getCurrentUser } from '@/lib/supabase/server'
import { getBusinessProfileByUserId } from '@/lib/businesses'
import { listActiveRequests } from '@/lib/cleaningRequests'
import { getSavedRequestIds } from '@/lib/savedOpportunities'
import { getConversationCountsByRequestIds } from '@/lib/messaging'
import { getCategoriesByIds } from '@/lib/categories'
import { SITE_NAME } from '@/config/site'
import { toggleSaved } from './actions'

export const metadata: Metadata = { title: `Opportunities: ${SITE_NAME}` }
export const dynamic = 'force-dynamic'

const FREQUENCY_LABELS: Record<string, string> = {
  one_time: 'One-time',
  weekly: 'Weekly',
  biweekly: 'Biweekly',
  monthly: 'Monthly',
  not_sure: 'Flexible',
}

function timeAgo(iso: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 3600) return `${Math.max(1, Math.floor(seconds / 60))}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  return `${Math.floor(seconds / 86400)}d ago`
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatBudget(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString()}`
}

export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: { all?: string; radius?: string; sort?: string }
}) {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/opportunities')

  const business = await getBusinessProfileByUserId(user.id)
  if (!business) redirect('/for-businesses')

  const showAllCategories = searchParams.all === '1'
  const ignoreRadius = searchParams.radius === 'all'
  const sort = searchParams.sort === 'distance' ? 'distance' : 'newest'

  const requests = await listActiveRequests({
    zip: business.zip ?? undefined,
    maxDistanceMiles: ignoreRadius ? undefined : business.serviceRadiusMiles,
    limit: 100,
  })

  const filtered = showAllCategories
    ? requests
    : requests.filter((r) => business.categoryIds.length === 0 || business.categoryIds.includes(r.categoryId))

  const sorted =
    sort === 'distance'
      ? [...filtered].sort((a, b) => (a.distanceMiles ?? Infinity) - (b.distanceMiles ?? Infinity))
      : [...filtered].sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())

  const categoryMap = await getCategoriesByIds(sorted.map((r) => r.categoryId))
  const savedIds = await getSavedRequestIds(business.id)
  const contactCounts = await getConversationCountsByRequestIds(sorted.map((r) => r.id))

  function withParam(key: string, value: string | null) {
    const params = new URLSearchParams()
    if (showAllCategories) params.set('all', '1')
    if (ignoreRadius) params.set('radius', 'all')
    if (sort === 'distance') params.set('sort', 'distance')
    if (value) params.set(key, value)
    else params.delete(key)
    return `/opportunities${params.toString() ? `?${params.toString()}` : ''}`
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Opportunities</h1>
      <p className="mt-1 text-sm text-muted">Real customer requests near you — reach out directly, no bidding.</p>

      <div className="mt-5 flex flex-wrap gap-2 text-sm">
        <Link
          href={withParam('all', showAllCategories ? null : '1')}
          className={`rounded-full border px-3 py-1.5 text-xs font-medium ${showAllCategories ? 'border-accent bg-accentSoft text-accent' : 'border-line text-muted'}`}
        >
          {showAllCategories ? 'All services' : 'My services only'}
        </Link>
        <Link
          href={withParam('radius', ignoreRadius ? null : 'all')}
          className={`rounded-full border px-3 py-1.5 text-xs font-medium ${ignoreRadius ? 'border-accent bg-accentSoft text-accent' : 'border-line text-muted'}`}
        >
          {ignoreRadius ? `Beyond ${business.serviceRadiusMiles} mi` : `Within ${business.serviceRadiusMiles} mi`}
        </Link>
        <Link
          href={withParam('sort', sort === 'distance' ? null : 'distance')}
          className={`rounded-full border px-3 py-1.5 text-xs font-medium ${sort === 'distance' ? 'border-accent bg-accentSoft text-accent' : 'border-line text-muted'}`}
        >
          Sort: {sort === 'distance' ? 'Nearest' : 'Newest'}
        </Link>
      </div>

      {sorted.length === 0 ? (
        <div className="mt-6 rounded-card border border-dashed border-line bg-white p-8 text-center">
          <p className="text-sm text-ink">
            New cleaning opportunities will appear here as customers in your area post requests. We&apos;ll notify
            you when something matches your services.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm">
            <Link href="/business/profile" className="font-medium text-accent hover:underline">
              Complete your profile
            </Link>
            <Link href="/business/profile" className="font-medium text-accent hover:underline">
              Set your service area
            </Link>
            <Link href="/account" className="font-medium text-accent hover:underline">
              Enable notifications
            </Link>
            <Link href={`/businesses/${business.id}`} className="font-medium text-accent hover:underline">
              Share your profile
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {sorted.map((r) => {
            const category = categoryMap.get(r.categoryId)
            const saved = savedIds.has(r.id)
            const contacted = contactCounts.get(r.id) ?? 0
            return (
              <div key={r.id} className="card-lift rounded-card border border-line bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-ink">{category?.name ?? 'Cleaning'}</p>
                      <span className="rounded-full bg-accentSoft px-2 py-0.5 text-[11px] font-medium text-accent">
                        Available
                      </span>
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {r.distanceMiles != null ? `${r.distanceMiles.toFixed(1)} mi · ${r.zip}` : r.zip}
                      </span>
                      <span>{FREQUENCY_LABELS[r.frequency] ?? r.frequency}</span>
                      {r.bedrooms != null && <span>{r.bedrooms} bd{r.bathrooms != null ? ` / ${r.bathrooms} ba` : ''}</span>}
                      {r.budgetCents != null && <span>Budget ~{formatBudget(r.budgetCents)}</span>}
                      <span title={formatDate(r.publishedAt)}>Posted {timeAgo(r.publishedAt)}</span>
                    </p>
                    {contacted > 0 && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-muted">
                        <Users className="h-3 w-3" />
                        {contacted} business{contacted === 1 ? '' : 'es'} already reached out
                      </p>
                    )}
                  </div>
                  <form action={toggleSaved}>
                    <input type="hidden" name="requestId" value={r.id} />
                    <input type="hidden" name="save" value={(!saved).toString()} />
                    <input type="hidden" name="returnTo" value="/opportunities" />
                    <button type="submit" aria-label={saved ? 'Unsave' : 'Save'} className="text-muted hover:text-accent">
                      <Bookmark className={`h-4 w-4 ${saved ? 'fill-accent text-accent' : ''}`} />
                    </button>
                  </form>
                </div>
                {r.details && <p className="mt-2 text-sm text-muted">{r.details}</p>}
                <div className="mt-3">
                  <Link
                    href={`/messages/new?requestId=${r.id}`}
                    className="inline-block rounded-sm bg-accent px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                  >
                    Message this customer
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
