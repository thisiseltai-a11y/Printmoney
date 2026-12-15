import { cookies } from 'next/headers'
import crypto from 'crypto'
import { getSupabase, dbConfigured } from './supabase'

export const SESSION_COOKIE = 'rokade_session'
const SESSION_DAYS = 180

export interface Player {
  id: number
  lichess_id: string
  lichess_username: string
  created_at: string
  lichess_access_token: string | null
  lichess_token_expires_at: string | null
}

// A still-valid access token to call Lichess's personalized puzzle API on
// the player's behalf, or null if they've never logged in since that scope
// was added, or their token has expired (no refresh-token flow for these
// unregistered public clients — they'll pick one up again next login).
export function validLichessToken(player: Player): string | null {
  if (!player.lichess_access_token || !player.lichess_token_expires_at) return null
  return new Date(player.lichess_token_expires_at) > new Date() ? player.lichess_access_token : null
}

export async function createSession(playerId: number): Promise<string> {
  const supabase = getSupabase()
  const token = crypto.randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const { error } = await supabase.from('sessions').insert({ token, player_id: playerId, expires_at: expiresAt })
  if (error) throw error
  return token
}

export async function destroySession(token: string): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  await supabase.from('sessions').delete().eq('token', token)
}

// Server Components / Route Handlers only — reads the session cookie and
// resolves the signed-in player, or null if not logged in / DB unavailable.
export async function getCurrentPlayer(): Promise<Player | null> {
  if (!dbConfigured()) return null
  const token = cookies().get(SESSION_COOKIE)?.value
  if (!token) return null

  const supabase = getSupabase()
  const { data: session } = await supabase
    .from('sessions')
    .select('player_id, expires_at')
    .eq('token', token)
    .maybeSingle()
  if (!session || new Date(session.expires_at) < new Date()) return null

  const { data: player } = await supabase.from('players').select('*').eq('id', session.player_id).maybeSingle()
  return (player as Player) || null
}

export interface UpsertPlayerResult {
  player: Player
  // True only the very first time this Lichess account ever logs in —
  // lets callers fire a one-time "real signup" conversion event without
  // double-counting every subsequent login as a new conversion.
  isNew: boolean
}

export async function upsertPlayerByLichessId(
  lichessId: string,
  lichessUsername: string,
  token: { accessToken: string; expiresAt: string }
): Promise<UpsertPlayerResult> {
  const supabase = getSupabase()
  const tokenFields = { lichess_access_token: token.accessToken, lichess_token_expires_at: token.expiresAt }
  const { data: existing } = await supabase.from('players').select('*').eq('lichess_id', lichessId).maybeSingle()
  if (existing) {
    await supabase
      .from('players')
      .update({ lichess_username: lichessUsername, ...tokenFields })
      .eq('id', existing.id)
    return { player: { ...existing, lichess_username: lichessUsername, ...tokenFields } as Player, isNew: false }
  }
  const { data, error } = await supabase
    .from('players')
    .insert({ lichess_id: lichessId, lichess_username: lichessUsername, ...tokenFields })
    .select()
    .single()
  if (error) throw error
  return { player: data as Player, isNew: true }
}
