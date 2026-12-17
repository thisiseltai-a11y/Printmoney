import { NextRequest, NextResponse } from 'next/server'
import { runSyncTick } from '@/lib/footballDataSync'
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
  return NextResponse.json({ ok: true, summary })
}
