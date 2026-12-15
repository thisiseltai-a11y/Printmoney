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

// puzzle:read/puzzle:write let us fetch and report puzzles personalized to
// the player's real Lichess puzzle rating (see getPersonalizedPuzzle below) —
// everything else the site does only ever touches public, unauthenticated
// Lichess endpoints.
const SCOPE = 'puzzle:read puzzle:write'

export function buildAuthorizeUrl(state: string, codeChallenge: string): string {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: LICHESS_CLIENT_ID,
    redirect_uri: redirectUri(),
    code_challenge_method: 'S256',
    code_challenge: codeChallenge,
    state,
    scope: SCOPE,
  })
  return `${AUTHORIZE_URL}?${params.toString()}`
}

interface TokenResponse {
  access_token: string
  token_type: string
  expires_in: number
}

export interface LichessToken {
  accessToken: string
  expiresAt: string
}

export async function exchangeCodeForToken(code: string, codeVerifier: string): Promise<LichessToken> {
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
  return {
    accessToken: data.access_token,
    expiresAt: new Date(Date.now() + data.expires_in * 1000).toISOString(),
  }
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

export interface PersonalizedPuzzle {
  id: string
  fen: string
  solution: string[]
  rating: number
}

export interface PuzzleBatchResult {
  puzzle: PersonalizedPuzzle | null
  // The player's own Lichess puzzle rating, after this call (reflects a
  // reported result immediately — this is what makes it "go up as you get
  // better" for real, rather than something Rokade tracks itself).
  yourRating: number | null
}

interface RawPuzzleAndGame {
  puzzle: { id: string; fen: string; solution: string[]; rating: number }
}

// Fetch (and optionally report the result of) a puzzle picked from the
// player's own Lichess puzzle queue — requires puzzle:read/puzzle:write on
// their access token. `previous` reports the prior puzzle's outcome in the
// same request Lichess recommends for this ("equivalent to calling the
// batch-select endpoint, and can sometimes save a request").
export async function getPersonalizedPuzzle(
  accessToken: string,
  previous?: { id: string; win: boolean }
): Promise<PuzzleBatchResult | null> {
  try {
    const headers = { Authorization: `Bearer ${accessToken}`, 'User-Agent': 'Rokade (rokadechess.com)' }
    const res = previous
      ? await fetch('https://lichess.org/api/puzzle/batch/mix?nb=1', {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ solutions: [{ id: previous.id, win: previous.win, rated: true }] }),
        })
      : await fetch('https://lichess.org/api/puzzle/batch/mix?nb=1', { headers, cache: 'no-store' })

    if (!res.ok) return null
    const data = await res.json()
    const raw = (data?.puzzles as RawPuzzleAndGame[] | undefined)?.[0]
    return {
      puzzle: raw ? { id: raw.puzzle.id, fen: raw.puzzle.fen, solution: raw.puzzle.solution, rating: raw.puzzle.rating } : null,
      yourRating: typeof data?.glicko?.rating === 'number' ? Math.round(data.glicko.rating) : null,
    }
  } catch {
    return null
  }
}
