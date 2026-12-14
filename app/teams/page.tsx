import type { Metadata } from 'next'
import TeamsList from './TeamsList'
import { getCurrentPlayer } from '@/lib/session'
import { getAllTeamsWithPoints, getPlayerTeam } from '@/lib/teams'

export const metadata: Metadata = { title: 'Teams: Rokade' }

export default async function TeamsPage() {
  const player = await getCurrentPlayer()
  const [teams, myTeam] = await Promise.all([
    getAllTeamsWithPoints(),
    player ? getPlayerTeam(player.id) : Promise.resolve(null),
  ])

  return (
    <div className="mx-auto max-w-3xl bg-bg px-6 py-10">
      <h1 className="font-grotesk text-3xl font-semibold text-ink">Teams</h1>
      <p className="mt-1 text-sm text-muted">Team points are members&apos; combined arena points this season.</p>
      <div className="mt-6">
        <TeamsList teams={teams} myTeam={myTeam} loggedIn={!!player} />
      </div>
    </div>
  )
}
