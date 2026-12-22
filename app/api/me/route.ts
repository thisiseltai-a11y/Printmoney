import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getUsername } from '@/lib/userProfiles'
import { getBusinessProfileByUserId } from '@/lib/businesses'

// Always-fresh identity for the client shell (Topbar/Sidebar/BottomNav).
// Most pages are statically generated, so the username/email/role AppShell
// receives as server props can be baked into a stale snapshot (e.g. from
// before the viewer set a username or registered a business) and never
// update until the next deploy. AppShell fetches this once on mount to
// self-correct.
export const dynamic = 'force-dynamic'

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ email: null, username: null, isBusiness: false })
  const [username, business] = await Promise.all([getUsername(user.id), getBusinessProfileByUserId(user.id)])
  return NextResponse.json({ email: user.email ?? null, username, isBusiness: !!business })
}
