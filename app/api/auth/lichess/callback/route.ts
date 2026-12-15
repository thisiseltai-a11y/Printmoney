import { NextRequest, NextResponse } from 'next/server'
import { exchangeCodeForToken, fetchLichessAccount } from '@/lib/lichess'
import { createSession, upsertPlayerByLichessId, SESSION_COOKIE } from '@/lib/session'

export async function GET(req: NextRequest) {
  const url = req.nextUrl
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  const next = req.cookies.get('lichess_oauth_next')?.value || '/'

  const expectedState = req.cookies.get('lichess_oauth_state')?.value
  const codeVerifier = req.cookies.get('lichess_pkce_verifier')?.value

  function fail(message: string) {
    const res = NextResponse.redirect(new URL(`/?login_error=${encodeURIComponent(message)}`, url))
    res.cookies.delete('lichess_pkce_verifier')
    res.cookies.delete('lichess_oauth_state')
    res.cookies.delete('lichess_oauth_next')
    return res
  }

  if (!code || !state || !expectedState || !codeVerifier) return fail('Missing login state. Try again.')
  if (state !== expectedState) return fail('Login state mismatch. Try again.')

  try {
    const token = await exchangeCodeForToken(code, codeVerifier)
    const account = await fetchLichessAccount(token.accessToken)
    const { player, isNew } = await upsertPlayerByLichessId(account.id, account.username, token)
    const sessionToken = await createSession(player.id)

    const redirectUrl = new URL(next, url)
    // Flags a genuinely new account (not a returning login) so the client can
    // fire a one-time ad-conversion event — see components/ConversionTracker.tsx.
    if (isNew) redirectUrl.searchParams.set('new_signup', '1')

    const res = NextResponse.redirect(redirectUrl)
    res.cookies.delete('lichess_pkce_verifier')
    res.cookies.delete('lichess_oauth_state')
    res.cookies.delete('lichess_oauth_next')
    res.cookies.set(SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 180,
      path: '/',
    })
    return res
  } catch (err) {
    console.error('Lichess OAuth callback failed:', err)
    const detail = err instanceof Error ? err.message : String(err)
    return fail(`Could not log in with Lichess: ${detail}`)
  }
}
