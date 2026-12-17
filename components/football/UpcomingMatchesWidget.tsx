'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import type { Match, MatchTeam } from '@/lib/footballData'
import type { MatchWinProbability } from '@/lib/matchPrediction'
import MatchProbabilityBars, { type ProbabilitySource } from './MatchProbabilityBars'

export interface UpcomingMatch {
  match: Match
  probability: MatchWinProbability | null
  source: ProbabilitySource
  marketUrl?: string
}

type Tab = 'today' | 'tomorrow' | 'next5'

function isSameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

function TeamName({ team }: { team: MatchTeam }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      {team.crest ? (
        <Image src={team.crest} alt="" width={20} height={20} className="h-5 w-5 shrink-0 object-contain" unoptimized />
      ) : (
        <div className="h-5 w-5 shrink-0 rounded-full bg-raised" />
      )}
      <span className="truncate text-sm text-ink">{team.name}</span>
    </div>
  )
}

export default function UpcomingMatchesWidget({ matches }: { matches: UpcomingMatch[] }) {
  const [tab, setTab] = useState<Tab>('today')

  const now = new Date()
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)

  const filtered = matches.filter(({ match }) => {
    const kickoff = new Date(match.utcDate)
    if (tab === 'today') return isSameLocalDay(kickoff, now)
    if (tab === 'tomorrow') return isSameLocalDay(kickoff, tomorrow)
    return true // next5: server already bounded the fetch window
  })

  return (
    <section className="rounded-card border border-line bg-panel p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-grotesk text-lg font-semibold text-ink">Upcoming matches</h2>
        <div className="flex gap-1 rounded-full bg-raised p-1 text-xs font-medium">
          {([
            ['today', 'Today'],
            ['tomorrow', 'Tomorrow'],
            ['next5', 'Next 5 days'],
          ] as [Tab, string][]).map(([value, label]) => (
            <button
              key={value}
              onClick={() => setTab(value)}
              className={`rounded-full px-3 py-1 transition ${
                tab === value ? 'bg-accent text-white' : 'text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">No fixtures in this window.</p>
      ) : (
        <div className="divide-y divide-line">
          {filtered.map(({ match, probability, source, marketUrl }) => (
            <div key={match.id} className="py-3 first:pt-0 last:pb-0">
              <Link href={`/matches/${match.id}`} className="flex items-center gap-3 hover:opacity-90">
                <div className="w-14 shrink-0 text-xs text-muted">
                  {new Date(match.utcDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
                <TeamName team={match.homeTeam} />
                <span className="shrink-0 text-xs text-muted">vs</span>
                <TeamName team={match.awayTeam} />
              </Link>
              {probability && (
                <div className="mt-2 pl-[4.25rem]">
                  <MatchProbabilityBars
                    probability={probability}
                    homeLabel={match.homeTeam.name.split(' ')[0]}
                    awayLabel={match.awayTeam.name.split(' ')[0]}
                    source={source}
                    marketUrl={marketUrl}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
