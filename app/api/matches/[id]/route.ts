import { NextResponse } from 'next/server'
import { getMatch } from '@/lib/footballData'

// Backs LiveMatchView's client-side polling. Reuses getMatch(), which calls
// fetch() with Next's data cache (`next: { revalidate: 20 }`) — so no
// matter how many browsers are polling this route for the same match, at
// most one real football-data.org request goes out every 20 seconds, same
// as if a single viewer had the page open.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const { match, error } = await getMatch(params.id)
  if (!match) {
    return NextResponse.json({ error: error ?? 'Match not found' }, { status: 404 })
  }
  return NextResponse.json({ match })
}
