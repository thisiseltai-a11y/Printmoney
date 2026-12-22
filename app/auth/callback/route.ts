import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { getSupabase, dbConfigured } from '@/lib/supabase'

function safeReturnPath(raw: string | null): string {
  if (raw && raw.startsWith('/') && !raw.startsWith('//')) return raw
  return '/'
}

// Where Google sends users back after app/(auth)/actions.ts's
// signInWithGoogle() redirects them to Google. Exchanges the auth code for
// a session, then branches on whether this Supabase Auth user already has
// a user_profiles row: existing users go straight to their destination,
// first-time Google sign-ins go pick a username at /signup/complete (see
// completeProfile() in actions.ts) since OAuth never gives us the chance
// to collect one before the account is created, unlike the password flow.
//
// A guest's in-progress request draft (app/post-request) is preserved in
// localStorage, not threaded through this redirect — unlike the old
// single prediction+option vote pair, a draft is a whole multi-field
// object, so the posting page itself claims it client-side once it sees
// an authenticated session, rather than this route round-tripping it.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get('code')
  const returnTo = safeReturnPath(searchParams.get('return'))

  // Supabase redirects here with these instead of `code` when it rejects
  // the sign-in itself — e.g. this email already has an account under a
  // different provider that isn't eligible for automatic linking. Surface
  // its own message rather than a generic one, since it's usually already
  // specific enough to act on (sign in with the original method instead).
  const oauthError = searchParams.get('error_description') || searchParams.get('error')
  if (oauthError) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(oauthError)}`)
  }

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent('Google sign-in failed.')}`)
  }

  const cookieStore = cookies()
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
      },
    },
  })

  const { data, error } = await supabase.auth.exchangeCodeForSession(code)
  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error?.message || 'Google sign-in failed.')}`)
  }
  const user = data.user

  let hasProfile = true
  if (dbConfigured()) {
    const { data: profile } = await getSupabase().from('user_profiles').select('user_id').eq('user_id', user.id).maybeSingle()
    hasProfile = !!profile
  }

  if (!hasProfile) {
    const completeParams = new URLSearchParams()
    if (returnTo !== '/') completeParams.set('return', returnTo)
    return NextResponse.redirect(`${origin}/signup/complete${completeParams.toString() ? `?${completeParams}` : ''}`)
  }

  return NextResponse.redirect(`${origin}${returnTo}`)
}
