'use client'

import { useState } from 'react'
import { Crown } from 'lucide-react'
import Link from 'next/link'
import Avatar from '@/components/Avatar'
import { SAMPLE_TEAMS } from '@/lib/sampleData'
import type { LeaderboardRow } from '@/lib/results'

type Category = 'solo' | 'teams'
type Period = 'weekly' | 'season'

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-sm px-4 py-2 text-sm font-medium transition ${
        active ? 'bg-lime text-bg' : 'border border-line text-muted hover:text-ink'
      }`}
    >
      {children}
    </button>
  )
}

interface Props {
  weekly: LeaderboardRow[]
  season: LeaderboardRow[]
}

export default function LeaderboardTabs({ weekly, season }: Props) {
  const [category, setCategory] = useState<Category>('solo')
  const [period, setPeriod] = useState<Period>('weekly')

  const soloRows = period === 'weekly' ? weekly : season
  const teamRows = [...SAMPLE_TEAMS].sort((a, b) => b.points - a.points)

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <TabButton active={category === 'solo'} onClick={() => setCategory('solo')}>
          Solo
        </TabButton>
        <TabButton active={category === 'teams'} onClick={() => setCategory('teams')}>
          Teams
        </TabButton>
      </div>

      {category === 'solo' && (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            <TabButton active={period === 'weekly'} onClick={() => setPeriod('weekly')}>
              Weekly
            </TabButton>
            <TabButton active={period === 'season'} onClick={() => setPeriod('season')}>
              Season
            </TabButton>
          </div>
          {soloRows.length === 0 ? (
            <p className="mt-5 text-sm text-muted">No finished arenas yet. Check back after this week&apos;s arena.</p>
          ) : (
            <div className="mt-5 overflow-hidden rounded-card border border-line">
              {soloRows.map((row) => (
                <div
                  key={row.username}
                  className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0"
                >
                  <span className="w-6 text-sm font-semibold text-muted">{row.rank}</span>
                  {row.rank === 1 ? <Crown className="h-4 w-4 shrink-0 text-lime" /> : <span className="w-4" />}
                  <Avatar username={row.username} size={28} />
                  <span className="flex-1 truncate text-sm font-medium text-ink">{row.username}</span>
                  <span className="text-sm font-semibold text-ink">{row.points} pts</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {category === 'teams' && (
        <div className="mt-5 overflow-hidden rounded-card border border-line">
          {teamRows.map((team, i) => (
            <Link
              key={team.id}
              href={`/teams/${team.id}`}
              className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0 hover:bg-raised"
            >
              <span className="w-6 text-sm font-semibold text-muted">{i + 1}</span>
              {i === 0 ? <Crown className="h-4 w-4 shrink-0 text-lime" /> : <span className="w-4" />}
              <span className="flex-1 truncate text-sm font-medium text-ink">{team.name}</span>
              <span className="text-xs text-muted">{team.members.length} members</span>
              <span className="text-sm font-semibold text-ink">{team.points} pts</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
