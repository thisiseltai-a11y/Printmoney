'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/admin'
import { updateSubscriptionPlanPricing } from '@/lib/adminMarketplace'

export async function updatePlanPricingAction(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) return

  const planId = Number(formData.get('planId'))
  const priceDollars = Number(formData.get('priceDollars'))
  const allowance = Number(formData.get('allowance'))
  if (!Number.isFinite(planId)) return

  await updateSubscriptionPlanPricing(
    planId,
    {
      priceCents: Number.isFinite(priceDollars) ? Math.round(priceDollars * 100) : undefined,
      monthlyConversationAllowance: Number.isFinite(allowance) ? allowance : undefined,
    },
    admin.id
  )
  revalidatePath('/admin/pricing')
  revalidatePath('/for-businesses')
  revalidatePath('/pricing')
}
