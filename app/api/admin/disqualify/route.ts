import { NextResponse } from 'next/server'
import { getCurrentPlayer } from '@/lib/session'
import { isAdmin, disqualifyAndRecompute } from '@/lib/admin'

export async function POST(req: Request) {
  const player = await getCurrentPlayer()
  if (!player || !isAdmin(player.lichess_username)) return NextResponse.json({ error: 'not authorized' }, { status: 403 })

  const body = await req.json().catch(() => ({}))
  const arenaId = Number(body?.arenaId)
  if (!Number.isFinite(arenaId)) return NextResponse.json({ error: 'Missing arenaId' }, { status: 400 })

  const result = await disqualifyAndRecompute(arenaId)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })
  return NextResponse.json({ ok: true })
}
