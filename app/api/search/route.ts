import { NextRequest, NextResponse } from 'next/server'
import { currentSeason } from '@/lib/footballDataSync'
import { searchPlayers, searchTeams } from '@/lib/playerStats'
import { SUPPORTED_COMPETITIONS } from '@/lib/footballData'

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim() ?? ''
  if (q.length < 2) return NextResponse.json({ players: [], teams: [], leagues: [] })

  const season = currentSeason()
  const [{ rows: players }, { rows: teams }] = await Promise.all([
    searchPlayers({ season, query: q, limit: 5 }),
    searchTeams(q, season, 5),
  ])

  const leagues = SUPPORTED_COMPETITIONS.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()))

  return NextResponse.json({
    players: players.map((p) => ({ id: p.player_id, name: p.player_name, teamName: p.team_name, teamCrest: p.team_crest })),
    teams: teams.map((t) => ({ id: t.team_id, name: t.team_name, crest: t.team_crest })),
    leagues,
  })
}
