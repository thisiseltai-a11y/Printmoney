import { NextRequest, NextResponse } from 'next/server'
import { generatePkce, generateState, buildAuthorizeUrl } from '@/lib/lichess'

export async function GET(req: NextRequest) {
  const { codeVerifier, codeChallenge } = generatePkce()
  const state = generateState()

  const res = NextResponse.redirect(buildAuthorizeUrl(state, codeChallenge))
  const cookieOpts = {
    httpOnly: true,
    secure: true,
    sameSite: 'lax' as const,
    maxAge: 60 * 10,
    path: '/',
  }
  res.cookies.set('lichess_pkce_verifier', codeVerifier, cookieOpts)
  res.cookies.set('lichess_oauth_state', state, cookieOpts)

  const next = req.nextUrl.searchParams.get('next')
  if (next && next.startsWith('/')) res.cookies.set('lichess_oauth_next', next, cookieOpts)

  return res
}
