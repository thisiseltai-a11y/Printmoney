'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { getCurrentUser } from '@/lib/supabase/server'
import { setRequestStatus, type RequestStatus } from '@/lib/cleaningRequests'

const ALLOWED_STATUSES: RequestStatus[] = ['active', 'completed', 'closed']

export async function updateRequestStatus(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/my-requests')

  const requestId = Number(formData.get('requestId'))
  const status = String(formData.get('status') || '') as RequestStatus
  if (!Number.isFinite(requestId) || !ALLOWED_STATUSES.includes(status)) redirect('/my-requests')

  await setRequestStatus(requestId, user.id, status)
  revalidatePath('/my-requests')
  redirect('/my-requests')
}
