'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/server'
import { addToWatchlist, removeFromWatchlist } from '@/lib/watchlist'

export async function toggleWatchlist(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const teamId = Number(formData.get('teamId'))
  const teamName = String(formData.get('teamName') || '')
  const teamCrest = (formData.get('teamCrest') as string) || null
  const nextAction = String(formData.get('action') || 'add')

  if (nextAction === 'remove') {
    await removeFromWatchlist(user.id, teamId)
  } else {
    await addToWatchlist(user.id, teamId, teamName, teamCrest)
  }

  revalidatePath(`/teams/${teamId}`)
  revalidatePath('/watchlist')
}
