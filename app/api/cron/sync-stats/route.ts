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

  const summary = await runSyncTick()
  // Standings are freshest right after the stats sync above, so the
  // standalone-prediction generation/resolution cycle runs right here
  // rather than as a second cron entry (this project's Hobby plan is
  // effectively limited to one cron schedule).
  await runGenerationCycle()
  return NextResponse.json({ ok: true, summary })
}
