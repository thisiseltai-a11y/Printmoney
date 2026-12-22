'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/server'
import { getConversationById, sendMessage, markCustomerAcquired, MessagingError } from '@/lib/messaging'
import { getBusinessProfileById } from '@/lib/businesses'
import { blockUser, createReport } from '@/lib/trustSafety'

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

async function otherParticipantId(conversationId: number, currentUserId: string): Promise<string | null> {
  const conversation = await getConversationById(conversationId)
  if (!conversation) return null
  if (currentUserId === conversation.consumerId) {
    const business = await getBusinessProfileById(conversation.businessId)
    return business?.userId ?? null
  }
  return conversation.consumerId
}

export async function blockParticipantAction(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const conversationId = Number(formData.get('conversationId'))
  if (!Number.isFinite(conversationId)) return

  const otherId = await otherParticipantId(conversationId, user.id)
  if (otherId) await blockUser(user.id, otherId)
  revalidatePath(`/messages/${conversationId}`)
}

export async function reportParticipantAction(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const conversationId = Number(formData.get('conversationId'))
  const reason = String(formData.get('reason') || '').trim()
  if (!Number.isFinite(conversationId) || !reason) return

  const otherId = await otherParticipantId(conversationId, user.id)
  if (otherId) await createReport(user.id, 'user', otherId, reason)
  revalidatePath(`/messages/${conversationId}`)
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
