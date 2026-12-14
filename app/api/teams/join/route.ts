import { NextResponse } from 'next/server'
import { getCurrentPlayer } from '@/lib/session'
import { joinTeam } from '@/lib/teams'

export async function POST(req: Request) {
  const player = await getCurrentPlayer()
  if (!player) return NextResponse.json({ error: 'not logged in' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const slug = typeof body?.slug === 'string' ? body.slug : ''
  if (!slug) return NextResponse.json({ error: 'Missing team' }, { status: 400 })

  const result = await joinTeam(player.id, slug)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })
  return NextResponse.json({ slug: result.slug })
}
