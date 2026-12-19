import { NextRequest, NextResponse } from 'next/server'
import { runSyncTick } from '@/lib/footballDataSync'
import { runGenerationCycle } from '@/lib/predictionGeneration'
import { dbConfigured } from '@/lib/supabase'

export const dynamic = 'force-dynamic'
// Requires Fluid Compute on this Vercel project (default for new projects —
// verify in Project Settings → Functions if this ever times out instead of
// completing). See the long comment above TICK_DEADLINE_MS in
// lib/footballDataSync.ts for why 280s is safe to request even on Hobby.
export const maxDuration = 280

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (!dbConfigured() || !process.env.FOOTBALL_DATA_API_KEY) {
    return NextResponse.json({ error: 'Supabase or football-data.org API key not configured' }, { status: 503 })
  }

  // Vercel Hobby allows multiple daily cron entries, each individually
  // capped at once a day — vercel.json schedules this route at 06:00 and
  // 18:00 UTC daily (no squad resync, full budget to the match-detail
  // backlog) plus once a week (Monday 03:00 UTC, ?fullSquad=1) to refresh
  // player bios, which barely change outside transfer windows.
  const fullSquad = request.nextUrl.searchParams.get('fullSquad') === '1'
  const summary = await runSyncTick({ trigger: 'cron', fullSquad })
  if (summary.skipped) {
    // Another invocation (the admin "Run sync now" button, or an
    // overlapping cron entry) was already running — not an error, just
    // nothing to do this time. See runSyncTick's run-lock comment.
    return NextResponse.json({ ok: true, skipped: summary.reason })
  }
  // Standings are freshest right after the stats sync above, so the
  // standalone-prediction generation/resolution cycle runs right here
  // rather than as a separate cron entry.
  await runGenerationCycle()
  return NextResponse.json({ ok: true, summary: summary.competitions })
}
