import { NextResponse } from 'next/server'
import { getCurrentPlayer } from '@/lib/session'
import { recordPuzzleSolve } from '@/lib/puzzleProgress'

export async function POST(req: Request) {
  const player = await getCurrentPlayer()
  if (!player) return NextResponse.json({ error: 'not logged in' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const puzzleId = typeof body?.puzzleId === 'string' ? body.puzzleId : 'unknown'

  const { streak } = await recordPuzzleSolve(player.id, puzzleId)
  return NextResponse.json({ streak })
}
