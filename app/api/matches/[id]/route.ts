import { NextResponse } from 'next/server'
import { getMatch } from '@/lib/footballData'

// Backs LiveMatchView's client-side polling. Reuses getMatch(), which calls
// fetch() with Next's data cache (`next: { revalidate: 60 }`) — so no
// matter how many browsers are polling this route for the same match, at
// most one real football-data.org request goes out per 60 seconds. Polling
// never increases our actual API usage beyond what the page already costs.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const { match, error } = await getMatch(params.id)
  if (!match) {
    return NextResponse.json({ error: error ?? 'Match not found' }, { status: 404 })
  }
  return NextResponse.json({ match })
}
