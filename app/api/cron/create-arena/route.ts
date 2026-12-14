import { NextRequest, NextResponse } from 'next/server'
import { createArenaIfNeeded } from '@/lib/arena'
import { recordResultsIfNeeded } from '@/lib/results'

// Without this, Next can statically optimize/cache this route at build time
// and serve that same cached response on every cron invocation forever,
// instead of actually re-running the check on each trigger.
export const dynamic = 'force-dynamic'

// Vercel's cron scheduler (see vercel.json) sends this Authorization header
// automatically when CRON_SECRET is set in the project's env vars — see
// https://vercel.com/docs/cron-jobs/manage-cron-jobs#securing-cron-jobs.
// Rejects any other caller so this can't be used to spam-create tournaments.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  // Order matters only in that recording results first would be pointless —
  // creation only acts when nothing's upcoming, and results-recording only
  // acts on arenas already past their end time, so there's no interaction
  // between the two either way.
  const created = await createArenaIfNeeded()
  const results = await recordResultsIfNeeded()
  return NextResponse.json({ created, results })
}
