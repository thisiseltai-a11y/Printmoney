import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { MapPin } from 'lucide-react'
import { getCurrentUser } from '@/lib/supabase/server'
import { getBusinessProfileByUserId } from '@/lib/businesses'
import { getSavedRequestIdsList, unsaveOpportunity } from '@/lib/savedOpportunities'
import { getRequestsByIds } from '@/lib/cleaningRequests'
import { getCategoriesByIds } from '@/lib/categories'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Saved opportunities: ${SITE_NAME}` }
export const dynamic = 'force-dynamic'

async function removeSaved(formData: FormData) {
  'use server'
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/saved')
  const business = await getBusinessProfileByUserId(user.id)
  if (!business) redirect('/for-businesses')
  const requestId = Number(formData.get('requestId'))
  if (Number.isFinite(requestId)) await unsaveOpportunity(business.id, requestId)
  redirect('/saved')
}

export default async function SavedOpportunitiesPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/saved')

  const business = await getBusinessProfileByUserId(user.id)
  if (!business) redirect('/for-businesses')

  const savedIds = await getSavedRequestIdsList(business.id)
  const requestMap = await getRequestsByIds(savedIds)
  const requests = savedIds.map((id) => requestMap.get(id)).filter((r): r is NonNullable<typeof r> => !!r)
  const categoryMap = await getCategoriesByIds(requests.map((r) => r.categoryId))

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Saved opportunities</h1>

      {requests.length === 0 ? (
        <div className="mt-6 rounded-card border border-dashed border-line bg-white p-8 text-center">
          <p className="text-sm text-muted">You haven&apos;t saved any opportunities yet.</p>
          <Link href="/opportunities" className="mt-3 inline-block rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90">
            Browse opportunities
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {requests.map((r) => (
            <div key={r.id} className="rounded-card border border-line bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink">{categoryMap.get(r.categoryId)?.name ?? 'Cleaning'}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                    <MapPin className="h-3 w-3" />
                    {r.zip}
                  </p>
                </div>
                <form action={removeSaved}>
                  <input type="hidden" name="requestId" value={r.id} />
                  <button type="submit" className="text-xs font-medium text-muted hover:text-critical">
                    Remove
                  </button>
                </form>
              </div>
              {r.status !== 'active' && (
                <p className="mt-2 text-xs text-muted/70">This request is no longer active.</p>
              )}
              {r.details && <p className="mt-2 text-sm text-muted">{r.details}</p>}
              <div className="mt-3">
                <Link href={`/messages?request=${r.id}`} className="inline-block rounded-sm bg-accent px-4 py-2 text-xs font-semibold text-white hover:opacity-90">
                  Message this customer
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
