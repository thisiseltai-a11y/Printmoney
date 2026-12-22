'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { getCurrentUser } from '@/lib/supabase/server'
import { createBusinessProfile, BusinessProfileError } from '@/lib/businesses'
import { isValidZip } from '@/lib/geo'

export async function registerBusiness(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/business/onboarding')

  const businessName = String(formData.get('businessName') || '').trim()
  const description = String(formData.get('description') || '').trim()
  const zip = String(formData.get('zip') || '').trim()
  const serviceRadiusMiles = Number(formData.get('serviceRadiusMiles') || 15)
  const website = String(formData.get('website') || '').trim()
  const categoryIds = formData
    .getAll('categoryIds')
    .map((v) => Number(v))
    .filter((n) => Number.isFinite(n))

  if (businessName.length < 2) {
    redirect(`/business/onboarding?error=${encodeURIComponent('Enter your business name.')}`)
  }
  if (!isValidZip(zip)) {
    redirect(`/business/onboarding?error=${encodeURIComponent('Enter a valid 5-digit ZIP code for your service area.')}`)
  }
  if (categoryIds.length === 0) {
    redirect(`/business/onboarding?error=${encodeURIComponent('Pick at least one service you offer.')}`)
  }

  try {
    await createBusinessProfile({
      userId: user.id,
      businessName,
      description: description || null,
      zip,
      serviceRadiusMiles: Number.isFinite(serviceRadiusMiles) ? serviceRadiusMiles : 15,
      categoryIds,
      website: website || null,
    })
  } catch (err) {
    const message = err instanceof BusinessProfileError ? err.message : 'Could not create your business profile.'
    redirect(`/business/onboarding?error=${encodeURIComponent(message)}`)
  }

  revalidatePath('/', 'layout')
  redirect('/business/dashboard?welcome=1')
}
