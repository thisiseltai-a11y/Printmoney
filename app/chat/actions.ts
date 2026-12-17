'use server'

import { getCurrentUser } from '@/lib/supabase/server'
import { postMessage, type PostMessageResult } from '@/lib/chat'

export async function sendMessage(roomId: number, body: string): Promise<PostMessageResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, reason: 'not_authenticated' }
  return postMessage(roomId, user.id, body)
}
