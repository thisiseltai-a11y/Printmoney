import type { Metadata } from 'next'
import Link from 'next/link'
import { MessagesSquare } from 'lucide-react'
import { getActiveRooms } from '@/lib/chat'
import { getMatch } from '@/lib/footballData'
import { getPrediction } from '@/lib/predictions'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Community: ${SITE_NAME}` }
export const revalidate = 60

async function describeRoom(subjectType: 'match' | 'prediction', subjectId: string) {
  if (subjectType === 'match') {
    const { match } = await getMatch(subjectId)
    if (!match) return null
    return { title: `${match.homeTeam.name} vs ${match.awayTeam.name}`, href: `/matches/${subjectId}?tab=chat` }
  }
  const prediction = await getPrediction(Number(subjectId))
  if (!prediction) return null
  return { title: prediction.title, href: `/predictions/${subjectId}` }
}

export default async function CommunityPage() {
  const rooms = await getActiveRooms(15)
  const described = await Promise.all(
    rooms.map(async (r) => {
      const info = await describeRoom(r.subjectType, r.subjectId)
      return info ? { ...r, ...info } : null
    })
  )
  const active = described.filter((r): r is NonNullable<typeof r> => !!r)

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-2">
        <MessagesSquare className="h-5 w-5 text-accent" />
        <h1 className="font-grotesk text-2xl font-semibold text-ink">Community</h1>
      </div>
      <p className="mt-1 text-sm text-muted">
        Discuss predictions and matches with other fans. Open any match or prediction to join its chat.
      </p>

      <div className="mt-6">
        {active.length === 0 ? (
          <div className="rounded-card border border-line bg-panel px-4 py-10 text-center">
            <p className="text-sm text-muted">Start the conversation. Football is better when fans disagree.</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/"
                className="rounded-sm bg-accent px-4 py-2.5 text-sm font-semibold text-bg transition hover:opacity-90"
              >
                Browse predictions →
              </Link>
              <Link
                href="/upcoming"
                className="rounded-sm border border-line px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-accent/50"
              >
                See upcoming matches →
              </Link>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-line rounded-card border border-line bg-panel px-4 py-1">
            {active.map((room) => (
              <Link
                key={`${room.subjectType}-${room.subjectId}`}
                href={room.href}
                className="flex items-center justify-between gap-3 py-3 transition hover:bg-raised/50 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{room.title}</p>
                  <p className="text-xs text-muted">{room.subjectType === 'match' ? 'Match discussion' : 'Prediction discussion'}</p>
                </div>
                <span className="shrink-0 text-xs text-muted">{room.messageCount} comments</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
