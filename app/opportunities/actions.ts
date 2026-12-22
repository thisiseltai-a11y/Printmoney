'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { getCurrentUser } from '@/lib/supabase/server'
import { getBusinessProfileByUserId } from '@/lib/businesses'
import { saveOpportunity, unsaveOpportunity } from '@/lib/savedOpportunities'

export async function toggleSaved(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/opportunities')

  const business = await getBusinessProfileByUserId(user.id)
  if (!business) redirect('/for-businesses')

  const requestId = Number(formData.get('requestId'))
  const save = formData.get('save') === 'true'
  const returnTo = String(formData.get('returnTo') || '/opportunities')
  if (!Number.isFinite(requestId)) redirect(returnTo)

  if (save) await saveOpportunity(business.id, requestId)
  else await unsaveOpportunity(business.id, requestId)

  revalidatePath('/opportunities')
  revalidatePath('/saved')
  redirect(returnTo)
}
