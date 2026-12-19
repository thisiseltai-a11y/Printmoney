import { NextResponse } from 'next/server'
import { getLiveMatches } from '@/lib/footballData'

// Backs LiveMatchesRail's client-side polling (Discover's "Live Now" rail,
// the /live page) — same pattern as app/api/matches/[id]/route.ts. Reuses
// getLiveMatches(), which shares Next's 20s data cache across every viewer,
// so this never increases real football-data.org request volume no matter
// how many people have a page with live scores open.
export async function GET() {
  const { rows, error } = await getLiveMatches()
  return NextResponse.json({ rows, error })
}
