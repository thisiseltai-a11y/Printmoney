import { NextRequest, NextResponse } from 'next/server'
import { runSyncTick } from '@/lib/footballDataSync'
import { runGenerationCycle } from '@/lib/predictionGeneration'
import { dbConfigured } from '@/lib/supabase'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (!dbConfigured() || !process.env.FOOTBALL_DATA_API_KEY) {
    return NextResponse.json({ error: 'Supabase or football-data.org API key not configured' }, { status: 503 })
  }

  // Vercel Hobby allows multiple daily cron entries (each capped at once a
  // day), so vercel.json schedules this route twice: once at 06:00 UTC with
  // a full squad-bio refresh, and again at 18:00 UTC with ?skipSquad=1 to
  // skip the redundant squad resync (rosters rarely change day to day) and
  // spend that time draining the match-detail backlog instead.
  const skipSquad = request.nextUrl.searchParams.get('skipSquad') === '1'
  const summary = await runSyncTick({ skipSquad })
  // Standings are freshest right after the stats sync above, so the
  // standalone-prediction generation/resolution cycle runs right here
  // rather than as a separate cron entry.
  await runGenerationCycle()
  return NextResponse.json({ ok: true, summary })
}
