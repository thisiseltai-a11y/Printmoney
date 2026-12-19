import Image from 'next/image'
import Link from 'next/link'
import { shortTeamName } from '@/lib/footballData'
import type { FormMatch, SeasonOverview, VenueSplit } from '@/lib/teamAnalytics'
import FormStrip from './FormStrip'

export interface HeadToHeadTeam {
  id: number
  name: string
  shortName?: string | null
  crest: string | null
  recent: FormMatch[]
  overview: SeasonOverview
  venueSplit: VenueSplit
  venueLabel: string
}

function TeamColumn({ team }: { team: HeadToHeadTeam }) {
  return (
    <div>
      <Link href={`/teams/${team.id}`} className="flex min-w-0 items-center gap-2 hover:text-accent">
        {team.crest ? (
          <Image src={team.crest} alt="" width={24} height={24} className="h-6 w-6 shrink-0 object-contain" unoptimized />
        ) : (
          <div className="h-6 w-6 shrink-0 rounded-full bg-raised" />
        )}
        <span className="truncate font-medium text-ink">{shortTeamName(team)}</span>
      </Link>

      <div className="mt-3">
        <FormStrip teamId={team.id} matches={team.recent} />
      </div>

      <dl className="mt-3 space-y-1.5 text-xs">
        <div className="flex items-center justify-between">
          <dt className="text-muted">Season record</dt>
          <dd className="text-ink">
            {team.overview.wins}W {team.overview.draws}D {team.overview.losses}L
          </dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-muted">Goals for/against</dt>
          <dd className="text-ink">
            {team.overview.goalsFor} / {team.overview.goalsAgainst}
          </dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-muted">{team.venueLabel} win rate</dt>
          <dd className="text-ink">
            {Math.round(team.venueSplit.winRate)}% ({team.venueSplit.played} played)
          </dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-muted">{team.venueLabel} goals/match</dt>
          <dd className="text-ink">{team.venueSplit.goalsPerMatch.toFixed(1)}</dd>
        </div>
      </dl>
    </div>
  )
}

export default function TeamHeadToHead({ home, away }: { home: HeadToHeadTeam; away: HeadToHeadTeam }) {
  return (
    <div className="grid grid-cols-2 gap-6">
      <TeamColumn team={home} />
      <TeamColumn team={away} />
    </div>
  )
}
