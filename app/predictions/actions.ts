'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentUser } from '@/lib/supabase/server'
import { castVote, type CastVoteResult } from '@/lib/predictions'

export async function submitVote(predictionId: number, optionId: number, path: string): Promise<CastVoteResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, reason: 'not_authenticated' }
  const result = await castVote(predictionId, optionId, user.id)
  if (result.ok) revalidatePath(path)
  return result
}
