import { NextRequest, NextResponse } from 'next/server'
import { createArenaIfNeeded } from '@/lib/arena'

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

  const result = await createArenaIfNeeded()
  return NextResponse.json(result)
}
