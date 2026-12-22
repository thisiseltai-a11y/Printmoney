import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Globe, MapPin, MessageSquare, ShieldCheck } from 'lucide-react'
import { getBusinessProfileById } from '@/lib/businesses'
import { getCategoriesByIds } from '@/lib/categories'
import { SITE_NAME } from '@/config/site'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const business = await getBusinessProfileById(Number(params.id))
  if (!business) return { title: `Business not found: ${SITE_NAME}` }
  return {
    title: `${business.businessName}: ${SITE_NAME}`,
    description: business.description?.slice(0, 160) || `${business.businessName} on ${SITE_NAME} — serving ${business.zip} and nearby areas.`,
    alternates: { canonical: `/businesses/${params.id}` },
  }
}

export default async function BusinessProfilePage({ params }: { params: { id: string } }) {
  const id = Number(params.id)
  if (!Number.isFinite(id)) notFound()

  const business = await getBusinessProfileById(id)
  if (!business) notFound()

  const categoryMap = await getCategoriesByIds(business.categoryIds)
  const categories = business.categoryIds.map((cid) => categoryMap.get(cid)).filter((c): c is NonNullable<typeof c> => !!c)

  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-grotesk text-2xl font-semibold text-ink">{business.businessName}</h1>
          {business.zip && (
            <p className="mt-1 flex items-center gap-1 text-sm text-muted">
              <MapPin className="h-4 w-4" />
              Serves {business.zip} and within {business.serviceRadiusMiles} miles
            </p>
          )}
        </div>
        {business.verificationStatus === 'verified' && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-accentSoft px-2.5 py-1 text-xs font-medium text-accent">
            <ShieldCheck className="h-3.5 w-3.5" /> Verified
          </span>
        )}
      </div>

      {categories.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {categories.map((c) => (
            <span key={c.id} className="rounded-full border border-line bg-panel px-2.5 py-1 text-xs text-ink">
              {c.name}
            </span>
          ))}
        </div>
      )}

      {business.description && <p className="mt-5 text-sm leading-relaxed text-muted">{business.description}</p>}

      {business.website && (
        <a
          href={business.website}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
        >
          <Globe className="h-4 w-4" />
          Visit website
        </a>
      )}

      <div className="mt-8 flex flex-col gap-2 sm:flex-row">
        <Link
          href={`/messages/new?businessId=${business.id}`}
          className="flex items-center justify-center gap-1.5 rounded-sm bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
        >
          <MessageSquare className="h-4 w-4" />
          Message this business
        </Link>
      </div>
      <p className="mt-3 text-xs text-muted/80">
        {SITE_NAME} doesn&apos;t perform background checks on listed businesses — always verify credentials
        directly before hiring.
      </p>
    </div>
  )
}
