'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/server'
import { getConversationById, sendMessage, markCustomerAcquired, MessagingError } from '@/lib/messaging'

export async function sendMessageAction(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const conversationId = Number(formData.get('conversationId'))
  const body = String(formData.get('body') || '')
  if (!Number.isFinite(conversationId) || !body.trim()) return

  await sendMessage(conversationId, user.id, body)
  revalidatePath(`/messages/${conversationId}`)
  revalidatePath('/messages')
}

export async function markAcquiredAction(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const conversationId = Number(formData.get('conversationId'))
  if (!Number.isFinite(conversationId)) return

  const conversation = await getConversationById(conversationId)
  if (!conversation) return

  try {
    await markCustomerAcquired(conversationId, user.id)
  } catch (err) {
    if (!(err instanceof MessagingError)) throw err
  }
  revalidatePath(`/messages/${conversationId}`)
}
