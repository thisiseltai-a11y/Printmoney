'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/admin'
import { adminCloseRequest } from '@/lib/adminMarketplace'

export async function closeRequestAction(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) return

  const requestId = Number(formData.get('requestId'))
  if (!Number.isFinite(requestId)) return

  await adminCloseRequest(requestId, admin.id)
  revalidatePath('/admin/requests')
}
