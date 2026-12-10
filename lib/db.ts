import { getSupabase } from './supabase'

export function dbConfigured(): boolean {
  return !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY)
}

function requireDb() {
  if (!dbConfigured()) {
    throw new Error('Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.')
  }
}

export type ChessLevel = 'beginner' | 'intermediate' | 'expert'

export class WaitlistError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

export interface WaitlistEntry {
  id: number
  name: string
  email: string
  phone: string
  level: ChessLevel
  city: string | null
  created_at: string
}

// One row per interested person — name/email/phone/level/city, so we know
// roughly where demand is concentrated and who's at what level before
// pitching a specific bar. Duplicate emails are rejected rather than
// silently upserted, so a repeat signup gets an honest "you're already on
// the list" instead of looking like it worked twice.
export async function addWaitlistEntry(input: {
  name: string
  email: string
  phone: string
  level: ChessLevel
  city?: string | null
}): Promise<WaitlistEntry> {
  requireDb()
  const supabase = getSupabase()
  const { data: existing } = await supabase
    .from('waitlist')
    .select('id')
    .eq('email', input.email)
    .maybeSingle()
  if (existing) throw new WaitlistError("You're already on the list. We'll be in touch.", 409)

  const { data, error } = await supabase
    .from('waitlist')
    .insert({
      name: input.name,
      email: input.email,
      phone: input.phone,
      level: input.level,
      city: input.city || null,
    })
    .select()
    .single()
  if (error) throw error
  return data as WaitlistEntry
}
