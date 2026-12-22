'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/admin'
import { setBusinessVerification } from '@/lib/adminMarketplace'
import { grantComplimentaryAccess, revokeComplimentaryAccess } from '@/lib/subscriptions'

export async function toggleVerificationAction(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) return

  const businessId = Number(formData.get('businessId'))
  const nextStatus = formData.get('nextStatus') === 'verified' ? 'verified' : 'unverified'
  if (!Number.isFinite(businessId)) return

  await setBusinessVerification(businessId, nextStatus, admin.id)
  revalidatePath('/admin/businesses')
}

export async function grantComplimentaryAction(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) return

  const businessId = Number(formData.get('businessId'))
  const planKey = String(formData.get('planKey') || 'business')
  const days = Number(formData.get('days') || 30)
  if (!Number.isFinite(businessId)) return

  await grantComplimentaryAccess(businessId, planKey, Number.isFinite(days) ? days : 30, admin.id)
  revalidatePath('/admin/businesses')
}

export async function revokeComplimentaryAction(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) return

  const businessId = Number(formData.get('businessId'))
  if (!Number.isFinite(businessId)) return

  await revokeComplimentaryAccess(businessId)
  revalidatePath('/admin/businesses')
}
