import { NextRequest, NextResponse } from 'next/server'
import { sweepRequestLifecycle } from '@/lib/cleaningRequests'
import { dbConfigured } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!dbConfigured()) return NextResponse.json({ error: 'Supabase not configured' }, { status: 503 })

  const result = await sweepRequestLifecycle()
  return NextResponse.json({ ok: true, ...result })
}
