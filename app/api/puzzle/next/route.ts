import { NextResponse } from 'next/server'
import { getNextPuzzle } from '@/lib/dailyPuzzle'
import { getPersonalizedPuzzle } from '@/lib/lichess'
import { getCurrentPlayer, validLichessToken } from '@/lib/session'

// Body is optional — omit it for the very first "next" puzzle. Once the
// player finishes a puzzle, the caller reports its id + outcome here so a
// logged-in player's real Lichess puzzle rating updates before we hand back
// the next one (see getPersonalizedPuzzle's doc comment).
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}))
  const previous =
    typeof body?.previousPuzzleId === 'string' && typeof body?.win === 'boolean'
      ? { id: body.previousPuzzleId, win: body.win }
      : undefined

  const player = await getCurrentPlayer()
  const token = player ? validLichessToken(player) : null

  if (token) {
    const result = await getPersonalizedPuzzle(token, previous)
    if (result?.puzzle) {
      return NextResponse.json({ ...result.puzzle, yourRating: result.yourRating, personalized: true })
    }
    // Falls through to the anonymous endpoint below if Lichess rejected the
    // token (expired/revoked) or had nothing to serve — never a dead end.
  }

  const puzzle = await getNextPuzzle()
  if (!puzzle) return NextResponse.json({ error: 'Could not load a puzzle' }, { status: 502 })
  return NextResponse.json({ ...puzzle, yourRating: null, personalized: false })
}
