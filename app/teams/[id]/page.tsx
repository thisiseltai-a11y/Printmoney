import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Crown } from 'lucide-react'
import Avatar from '@/components/Avatar'
import { SAMPLE_TEAMS } from '@/lib/sampleData'

export function generateMetadata({ params }: { params: { id: string } }): Metadata {
  const team = SAMPLE_TEAMS.find((t) => t.id === params.id)
  return { title: team ? `${team.name}: Rokade` : 'Team not found: Rokade' }
}

export default function TeamPage({ params }: { params: { id: string } }) {
  const team = SAMPLE_TEAMS.find((t) => t.id === params.id)
  if (!team) notFound()

  const members = [...team.members].sort((a, b) => b.points - a.points)

  return (
    <div className="mx-auto max-w-3xl bg-bg px-6 py-10">
      <h1 className="font-grotesk text-3xl font-semibold text-ink">{team.name}</h1>
      <p className="mt-1 text-sm text-muted">
        {team.members.length} members · <span className="font-semibold text-lime">{team.points} pts</span> this
        season
      </p>

      <div className="mt-6 overflow-hidden rounded-card border border-line">
        {members.map((member, i) => (
          <div key={member.username} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
            <span className="w-6 text-sm font-semibold text-muted">{i + 1}</span>
            {i === 0 ? <Crown className="h-4 w-4 shrink-0 text-lime" /> : <span className="w-4" />}
            <Avatar username={member.username} size={28} />
            <span className="flex-1 truncate text-sm font-medium text-ink">{member.username}</span>
            <span className="text-sm font-semibold text-ink">{member.points} pts</span>
          </div>
        ))}
      </div>
    </div>
  )
}
