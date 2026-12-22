'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { getCurrentUser } from '@/lib/supabase/server'
import {
  getBusinessProfileByUserId,
  updateBusinessProfile,
  addPortfolioPhoto,
  removePortfolioPhoto,
  BusinessProfileError,
} from '@/lib/businesses'
import { uploadBusinessImage, BusinessMediaError } from '@/lib/businessMedia'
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

async function requireOwnBusiness() {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/business/profile')
  const business = await getBusinessProfileByUserId(user.id)
  if (!business) redirect('/business/onboarding')
  return business
}

export async function uploadLogo(formData: FormData) {
  const business = await requireOwnBusiness()
  const file = formData.get('file')
  if (file instanceof File && file.size > 0) {
    try {
      const url = await uploadBusinessImage(business.id, file, 'logo')
      await updateBusinessProfile(business.id, { logoUrl: url })
    } catch (err) {
      const message = err instanceof BusinessMediaError || err instanceof BusinessProfileError ? err.message : 'Could not upload your logo.'
      redirect(`/business/profile?error=${encodeURIComponent(message)}`)
    }
  }
  revalidatePath('/business/profile')
  revalidatePath(`/businesses/${business.id}`)
  redirect('/business/profile')
}

export async function uploadCover(formData: FormData) {
  const business = await requireOwnBusiness()
  const file = formData.get('file')
  if (file instanceof File && file.size > 0) {
    try {
      const url = await uploadBusinessImage(business.id, file, 'cover')
      await updateBusinessProfile(business.id, { coverUrl: url })
    } catch (err) {
      const message = err instanceof BusinessMediaError || err instanceof BusinessProfileError ? err.message : 'Could not upload your cover image.'
      redirect(`/business/profile?error=${encodeURIComponent(message)}`)
    }
  }
  revalidatePath('/business/profile')
  revalidatePath(`/businesses/${business.id}`)
  redirect('/business/profile')
}

export async function uploadPortfolioPhoto(formData: FormData) {
  const business = await requireOwnBusiness()
  const file = formData.get('file')
  if (file instanceof File && file.size > 0) {
    try {
      const slot = `portfolio-${Date.now()}`
      const url = await uploadBusinessImage(business.id, file, slot)
      await addPortfolioPhoto(business.id, url)
    } catch (err) {
      const message = err instanceof BusinessMediaError || err instanceof BusinessProfileError ? err.message : 'Could not upload that photo.'
      redirect(`/business/profile?error=${encodeURIComponent(message)}`)
    }
  }
  revalidatePath('/business/profile')
  revalidatePath(`/businesses/${business.id}`)
  redirect('/business/profile')
}

export async function deletePortfolioPhoto(formData: FormData) {
  const business = await requireOwnBusiness()
  const photoId = Number(formData.get('photoId'))
  if (Number.isFinite(photoId)) await removePortfolioPhoto(photoId, business.id)
  revalidatePath('/business/profile')
  revalidatePath(`/businesses/${business.id}`)
  redirect('/business/profile')
}
