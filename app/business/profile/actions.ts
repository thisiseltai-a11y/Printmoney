'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { getCurrentUser } from '@/lib/supabase/server'
import { getBusinessProfileByUserId, updateBusinessProfile, BusinessProfileError } from '@/lib/businesses'
import { isValidZip } from '@/lib/geo'

export async function updateBusiness(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/business/profile')

  const business = await getBusinessProfileByUserId(user.id)
  if (!business) redirect('/business/onboarding')

  const businessName = String(formData.get('businessName') || '').trim()
  const description = String(formData.get('description') || '').trim()
  const zip = String(formData.get('zip') || '').trim()
  const serviceRadiusMiles = Number(formData.get('serviceRadiusMiles') || 15)
  const website = String(formData.get('website') || '').trim()
  const categoryIds = formData
    .getAll('categoryIds')
    .map((v) => Number(v))
    .filter((n) => Number.isFinite(n))

  if (businessName.length < 2) redirect(`/business/profile?error=${encodeURIComponent('Enter your business name.')}`)
  if (!isValidZip(zip)) redirect(`/business/profile?error=${encodeURIComponent('Enter a valid 5-digit ZIP code.')}`)
  if (categoryIds.length === 0) redirect(`/business/profile?error=${encodeURIComponent('Pick at least one service you offer.')}`)

  try {
    await updateBusinessProfile(business.id, {
      businessName,
      description: description || null,
      zip,
      serviceRadiusMiles: Number.isFinite(serviceRadiusMiles) ? serviceRadiusMiles : 15,
      categoryIds,
      website: website || null,
    })
  } catch (err) {
    const message = err instanceof BusinessProfileError ? err.message : 'Could not update your business profile.'
    redirect(`/business/profile?error=${encodeURIComponent(message)}`)
  }

  revalidatePath('/business/dashboard')
  redirect('/business/dashboard')
}
