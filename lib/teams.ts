import { getSupabase, dbConfigured } from './supabase'

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

export interface TeamSummary {
  id: number
  slug: string
  name: string
  memberCount: number
  points: number
}

// One query for every team's members + one query for every one of those
// members' arena points, aggregated in JS — avoids an N+1 per-team query at
// this community's scale (a handful of teams, dozens of members).
export async function getAllTeamsWithPoints(): Promise<TeamSummary[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()

  const { data: teams } = await supabase.from('teams').select('id, slug, name')
  if (!teams || teams.length === 0) return []

  const { data: members } = await supabase
    .from('team_members')
    .select('team_id, players(lichess_username)')

  const usernamesByTeam = new Map<number, string[]>()
  const allUsernames = new Set<string>()
  for (const m of members ?? []) {
    const player = Array.isArray(m.players) ? m.players[0] : m.players
    if (!player) continue
    const list = usernamesByTeam.get(m.team_id) ?? []
    list.push(player.lichess_username)
    usernamesByTeam.set(m.team_id, list)
    allUsernames.add(player.lichess_username)
  }

  const pointsByUsername = new Map<string, number>()
  if (allUsernames.size > 0) {
    const { data: results } = await supabase
      .from('arena_results')
      .select('lichess_username, score')
      .in('lichess_username', Array.from(allUsernames))
    for (const r of results ?? []) {
      pointsByUsername.set(r.lichess_username, (pointsByUsername.get(r.lichess_username) ?? 0) + r.score)
    }
  }

  return teams
    .map((t) => {
      const usernames = usernamesByTeam.get(t.id) ?? []
      return {
        id: t.id,
        slug: t.slug,
        name: t.name,
        memberCount: usernames.length,
        points: usernames.reduce((sum, u) => sum + (pointsByUsername.get(u) ?? 0), 0),
      }
    })
    .sort((a, b) => b.points - a.points)
}

export interface TeamMemberRow {
  username: string
  points: number
}

export interface TeamDetail {
  id: number
  slug: string
  name: string
  members: TeamMemberRow[]
  points: number
}

export async function getTeamBySlug(slug: string): Promise<TeamDetail | null> {
  if (!dbConfigured()) return null
  const supabase = getSupabase()

  const { data: team } = await supabase.from('teams').select('id, slug, name').eq('slug', slug).maybeSingle()
  if (!team) return null

  const { data: members } = await supabase
    .from('team_members')
    .select('players(lichess_username)')
    .eq('team_id', team.id)
  const usernames = (members ?? [])
    .map((m) => (Array.isArray(m.players) ? m.players[0] : m.players)?.lichess_username)
    .filter((u): u is string => !!u)

  const pointsByUsername = new Map<string, number>()
  if (usernames.length > 0) {
    const { data: results } = await supabase.from('arena_results').select('lichess_username, score').in('lichess_username', usernames)
    for (const r of results ?? []) {
      pointsByUsername.set(r.lichess_username, (pointsByUsername.get(r.lichess_username) ?? 0) + r.score)
    }
  }

  const memberRows = usernames.map((u) => ({ username: u, points: pointsByUsername.get(u) ?? 0 }))
  return {
    id: team.id,
    slug: team.slug,
    name: team.name,
    members: memberRows,
    points: memberRows.reduce((sum, m) => sum + m.points, 0),
  }
}

export interface PlayerTeam {
  slug: string
  name: string
}

export async function getPlayerTeam(playerId: number): Promise<PlayerTeam | null> {
  if (!dbConfigured()) return null
  const supabase = getSupabase()
  const { data } = await supabase.from('team_members').select('teams(slug, name)').eq('player_id', playerId).maybeSingle()
  if (!data) return null
  const team = Array.isArray(data.teams) ? data.teams[0] : data.teams
  return team ? { slug: team.slug, name: team.name } : null
}

interface ActionResult {
  ok: boolean
  error?: string
  slug?: string
}

export async function createTeam(playerId: number, rawName: string): Promise<ActionResult> {
  if (!dbConfigured()) return { ok: false, error: 'Teams aren’t available right now' }
  const name = rawName.trim()
  if (name.length < 2 || name.length > 40) return { ok: false, error: 'Team name must be 2-40 characters' }

  const supabase = getSupabase()
  const existingMembership = await getPlayerTeam(playerId)
  if (existingMembership) return { ok: false, error: 'You’re already on a team' }

  const base = slugify(name) || 'team'
  let slug = base
  for (let i = 2; i <= 50; i++) {
    const { data: taken } = await supabase.from('teams').select('id').eq('slug', slug).maybeSingle()
    if (!taken) break
    slug = `${base}-${i}`
  }

  const { data: team, error: teamError } = await supabase
    .from('teams')
    .insert({ slug, name, created_by: playerId })
    .select('id, slug')
    .single()
  if (teamError || !team) return { ok: false, error: 'Could not create team' }

  const { error: memberError } = await supabase.from('team_members').insert({ team_id: team.id, player_id: playerId })
  if (memberError) {
    await supabase.from('teams').delete().eq('id', team.id)
    return { ok: false, error: 'Could not create team' }
  }

  return { ok: true, slug: team.slug }
}

export async function joinTeam(playerId: number, slug: string): Promise<ActionResult> {
  if (!dbConfigured()) return { ok: false, error: 'Teams aren’t available right now' }
  const supabase = getSupabase()

  const existingMembership = await getPlayerTeam(playerId)
  if (existingMembership) return { ok: false, error: 'You’re already on a team' }

  const { data: team } = await supabase.from('teams').select('id, slug').eq('slug', slug).maybeSingle()
  if (!team) return { ok: false, error: 'Team not found' }

  const { error } = await supabase.from('team_members').insert({ team_id: team.id, player_id: playerId })
  if (error) return { ok: false, error: 'Could not join team' }

  return { ok: true, slug: team.slug }
}

export async function leaveTeam(playerId: number): Promise<ActionResult> {
  if (!dbConfigured()) return { ok: false, error: 'Teams aren’t available right now' }
  const supabase = getSupabase()
  const { error } = await supabase.from('team_members').delete().eq('player_id', playerId)
  if (error) return { ok: false, error: 'Could not leave team' }
  return { ok: true }
}
