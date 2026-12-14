import { NextResponse } from 'next/server'
import { getCurrentPlayer } from '@/lib/session'
import { leaveTeam } from '@/lib/teams'

export async function POST() {
  const player = await getCurrentPlayer()
  if (!player) return NextResponse.json({ error: 'not logged in' }, { status: 401 })

  const result = await leaveTeam(player.id)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })
  return NextResponse.json({ ok: true })
}
