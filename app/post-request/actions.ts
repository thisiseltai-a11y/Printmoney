'use server'

import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/server'
import { createRequest, CleaningRequestError } from '@/lib/cleaningRequests'
import { isValidZip } from '@/lib/geo'
import { matchRequestToBusinesses } from '@/lib/notificationMatching'
import type { RequestFrequency } from '@/lib/cleaningRequests'

const VALID_FREQUENCIES: RequestFrequency[] = ['one_time', 'weekly', 'biweekly', 'monthly', 'not_sure']

export async function submitRequest(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/signup?return=' + encodeURIComponent('/post-request?claim=1'))

  const categoryId = Number(formData.get('categoryId'))
  const zip = String(formData.get('zip') || '').trim()
  const propertyType = String(formData.get('propertyType') || '').trim() || null
  const bedroomsRaw = formData.get('bedrooms')
  const bathroomsRaw = formData.get('bathrooms')
  const frequency = String(formData.get('frequency') || 'not_sure') as RequestFrequency
  const preferredDate = String(formData.get('preferredDate') || '').trim() || null
  const budgetRaw = formData.get('budgetDollars')
  const openToQuotes = formData.get('openToQuotes') === 'on'
  const details = String(formData.get('details') || '').trim() || null

  if (!Number.isFinite(categoryId) || categoryId <= 0) {
    redirect('/post-request?error=' + encodeURIComponent('Pick what kind of cleaning you need.'))
  }
  if (!isValidZip(zip)) {
    redirect('/post-request?error=' + encodeURIComponent('Enter a valid 5-digit ZIP code.'))
  }
  if (!VALID_FREQUENCIES.includes(frequency)) {
    redirect('/post-request?error=' + encodeURIComponent('Pick how often you need cleaning.'))
  }
  if (bedroomsRaw == null || bedroomsRaw === '') {
    redirect('/post-request?error=' + encodeURIComponent('Pick your property size.'))
  }
  if (!preferredDate) {
    redirect('/post-request?error=' + encodeURIComponent('Pick a preferred timeframe.'))
  }

  const bedrooms = bedroomsRaw ? Number(bedroomsRaw) : null
  const bathrooms = bathroomsRaw ? Number(bathroomsRaw) : null
  const budgetCents = budgetRaw && Number(budgetRaw) > 0 ? Math.round(Number(budgetRaw) * 100) : null

  try {
    const request = await createRequest({
      consumerId: user.id,
      categoryId,
      zip,
      propertyType,
      bedrooms: bedrooms != null && Number.isFinite(bedrooms) ? bedrooms : null,
      bathrooms: bathrooms != null && Number.isFinite(bathrooms) ? bathrooms : null,
      frequency,
      preferredDate,
      budgetCents,
      openToQuotes,
      details,
    })
    try {
      await matchRequestToBusinesses(request)
    } catch (matchErr) {
      // Matching/notifying businesses is best-effort — the request itself
      // already published successfully, so a notification failure here
      // must never block the consumer's success redirect.
      console.error('matchRequestToBusinesses failed:', matchErr)
    }
    redirect(`/post-request/success?id=${request.id}`)
  } catch (err) {
    if (err instanceof CleaningRequestError) {
      redirect('/post-request?error=' + encodeURIComponent(err.message))
    }
    throw err
  }
}
