import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { MapPin } from 'lucide-react'
import { getCategoriesForIndustry } from '@/lib/categories'
import { listBusinessDirectory } from '@/lib/businesses'
import { SITE_NAME, LAUNCH_MARKET_NAME } from '@/config/site'
import DirectoryFilters from '@/components/directory/DirectoryFilters'

export const metadata: Metadata = {
  title: `Find cleaning businesses: ${SITE_NAME}`,
  description: `Browse independent house cleaning businesses near you, free, no signup required to look.`,
  alternates: { canonical: '/cleaners' },
}
export const dynamic = 'force-dynamic'

export default async function CleanersDirectoryPage({
  searchParams,
}: {
  searchParams: { category?: string; zip?: string }
}) {
  const categories = await getCategoriesForIndustry('cleaning')
  const category = searchParams.category ? categories.find((c) => c.key === searchParams.category) : undefined
  const businesses = await listBusinessDirectory({ categoryId: category?.id, zip: searchParams.zip, limit: 60 })

  return (
    <div className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Cleaning businesses in {LAUNCH_MARKET_NAME}</h1>
      <p className="mt-1 text-sm text-muted">Browse freely — no account needed. Message a business once you&apos;re signed in.</p>

      <div className="mt-6">
        <Suspense fallback={null}>
          <DirectoryFilters categories={categories} />
        </Suspense>
      </div>

      {businesses.length === 0 ? (
        <div className="mt-6 rounded-card border border-dashed border-line bg-white p-8 text-center">
          <p className="text-sm text-muted">
            {searchParams.zip || searchParams.category
              ? 'No businesses match those filters yet.'
              : `Cleaning businesses in ${LAUNCH_MARKET_NAME} are joining now — check back soon.`}
          </p>
          <p className="mt-3 text-sm text-ink">
            Don&apos;t see what you&apos;re looking for? Post a cleaning request for free and give local
            professionals a chance to connect with you.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <Link href="/post-request" className="inline-block rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90">
              Post a request
            </Link>
            <Link href="/for-businesses" className="inline-block rounded-sm border border-line px-4 py-2 text-sm font-semibold text-ink hover:border-accent/50">
              Are you a cleaning business? List yours free
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {businesses.map((b) => (
            <Link key={b.id} href={`/businesses/${b.id}`} className="card-lift rounded-card border border-line bg-white p-4">
              <p className="text-sm font-semibold text-ink">{b.businessName}</p>
              {b.zip && (
                <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                  <MapPin className="h-3 w-3" />
                  {b.distanceMiles != null ? `${b.distanceMiles.toFixed(1)} mi away` : `Serves ${b.zip} and nearby`}
                </p>
              )}
              {b.description && <p className="mt-2 line-clamp-2 text-xs text-muted">{b.description}</p>}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
