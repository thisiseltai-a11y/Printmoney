import crypto from 'crypto'

// Lichess supports PKCE with no client secret ("unregistered public clients") —
// see https://lichess.org/api#tag/OAuth. S256 is the only accepted challenge method.
const AUTHORIZE_URL = 'https://lichess.org/oauth'
const TOKEN_URL = 'https://lichess.org/api/token'
export const LICHESS_CLIENT_ID = process.env.LICHESS_CLIENT_ID || 'rokade-chess'

export function lichessConfigured(): boolean {
  return !!process.env.NEXT_PUBLIC_BASE_URL
}

function base64url(input: Buffer): string {
  return input.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function generatePkce() {
  const codeVerifier = base64url(crypto.randomBytes(32))
  const codeChallenge = base64url(crypto.createHash('sha256').update(codeVerifier).digest())
  return { codeVerifier, codeChallenge }
}

export function generateState(): string {
  return base64url(crypto.randomBytes(16))
}

function redirectUri(): string {
  const base = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, '') || 'http://localhost:3000'
  return `${base}/api/auth/lichess/callback`
}

export function buildAuthorizeUrl(state: string, codeChallenge: string): string {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: LICHESS_CLIENT_ID,
    redirect_uri: redirectUri(),
    code_challenge_method: 'S256',
    code_challenge: codeChallenge,
    state,
  })
  return `${AUTHORIZE_URL}?${params.toString()}`
}

interface TokenResponse {
  access_token: string
  token_type: string
  expires_in: number
}

export async function exchangeCodeForToken(code: string, codeVerifier: string): Promise<string> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      code,
      code_verifier: codeVerifier,
      redirect_uri: redirectUri(),
      client_id: LICHESS_CLIENT_ID,
    }),
  })
  if (!res.ok) throw new Error(`Lichess token exchange failed: ${res.status} ${await res.text()}`)
  const data = (await res.json()) as TokenResponse
  return data.access_token
}

export interface LichessAccount {
  id: string
  username: string
}

export async function fetchLichessAccount(accessToken: string): Promise<LichessAccount> {
  const res = await fetch('https://lichess.org/api/account', {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!res.ok) throw new Error(`Lichess account fetch failed: ${res.status}`)
  const data = await res.json()
  return { id: data.id, username: data.username }
}

export interface LichessProfile {
  blitzRating: number | null
  gamesPlayed: number
  createdAt: number
}

// Public, unauthenticated — no token needed. Used to show a real rating on
// the profile page. Blitz is a placeholder pick for "the" rating until Step
// 2's tournament config decides the real arena time control.
export async function fetchLichessProfile(username: string): Promise<LichessProfile | null> {
  const res = await fetch(`https://lichess.org/api/user/${encodeURIComponent(username)}`)
  if (!res.ok) return null
  const data = await res.json()
  return {
    blitzRating: data?.perfs?.blitz?.rating ?? null,
    gamesPlayed: data?.count?.all ?? 0,
    createdAt: data?.createdAt ?? 0,
  }
}
