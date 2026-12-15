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
    const player = await upsertPlayerByLichessId(account.id, account.username, token)
    const sessionToken = await createSession(player.id)

    const res = NextResponse.redirect(new URL(next, url))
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
