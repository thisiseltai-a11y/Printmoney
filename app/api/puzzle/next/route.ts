import { NextResponse } from 'next/server'
import { getNextPuzzle } from '@/lib/dailyPuzzle'

export async function GET() {
  const puzzle = await getNextPuzzle()
  if (!puzzle) return NextResponse.json({ error: 'Could not load a puzzle' }, { status: 502 })
  return NextResponse.json(puzzle)
}
