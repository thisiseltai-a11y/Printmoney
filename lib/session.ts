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

export async function upsertPlayerByLichessId(lichessId: string, lichessUsername: string): Promise<Player> {
  const supabase = getSupabase()
  const { data: existing } = await supabase.from('players').select('*').eq('lichess_id', lichessId).maybeSingle()
  if (existing) {
    if (existing.lichess_username !== lichessUsername) {
      await supabase.from('players').update({ lichess_username: lichessUsername }).eq('id', existing.id)
    }
    return existing as Player
  }
  const { data, error } = await supabase
    .from('players')
    .insert({ lichess_id: lichessId, lichess_username: lichessUsername })
    .select()
    .single()
  if (error) throw error
  return data as Player
}
