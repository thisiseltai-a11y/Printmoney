import { NextResponse } from 'next/server'
import { getCurrentPlayer } from '@/lib/session'
import { createTeam } from '@/lib/teams'

export async function POST(req: Request) {
  const player = await getCurrentPlayer()
  if (!player) return NextResponse.json({ error: 'not logged in' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const name = typeof body?.name === 'string' ? body.name : ''

  const result = await createTeam(player.id, name)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })
  return NextResponse.json({ slug: result.slug })
}
