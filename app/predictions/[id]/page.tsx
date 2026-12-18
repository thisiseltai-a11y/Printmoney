import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  getPrediction,
  getPredictionsForMatch,
  getPredictionParticipation,
  getUserVote,
  getDisplayStatus,
} from '@/lib/predictions'
import { getMatch, SUPPORTED_COMPETITIONS } from '@/lib/footballData'
import { ensureDiscussionRoom, getRoomMessages } from '@/lib/chat'
import { getCurrentUser } from '@/lib/supabase/server'
import { getUsername } from '@/lib/userProfiles'
import PredictionCard from '@/components/predictions/PredictionCard'
import ChatRoom from '@/components/chat/ChatRoom'
import { SITE_NAME } from '@/config/site'

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const prediction = await getPrediction(Number(params.id))
  if (!prediction) return { title: `Prediction: ${SITE_NAME}` }
  return {
    title: `${prediction.title} — ${SITE_NAME}`,
    description: `${prediction.resolutionCriteria} Predict for free and see what other fans think.`,
    alternates: { canonical: `/predictions/${prediction.id}` },
    openGraph: {
      title: prediction.title,
      description: prediction.resolutionCriteria,
      type: 'website',
    },
  }
}

export default async function PredictionPage({ params }: { params: { id: string } }) {
  const prediction = await getPrediction(Number(params.id))
  if (!prediction) notFound()

  const path = `/predictions/${params.id}`
  const [user, participation] = await Promise.all([getCurrentUser(), getPredictionParticipation(prediction.id)])
  const [userVoteOptionId, username] = await Promise.all([
    user ? getUserVote(prediction.id, user.id) : Promise.resolve(null),
    user ? getUsername(user.id) : Promise.resolve(null),
  ])

  const { match } = prediction.relatedMatchId ? await getMatch(prediction.relatedMatchId) : { match: null }

  const related = prediction.relatedMatchId ? await getPredictionsForMatch(prediction.relatedMatchId) : []
  const otherPredictions = related.filter((p) => p.id !== prediction.id)

  const roomId = await ensureDiscussionRoom('prediction', prediction.id)
  const messages = roomId ? await getRoomMessages(roomId, 50) : []
  const displayStatus = getDisplayStatus(prediction)

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <nav className="text-xs text-muted">
        <Link href="/" className="hover:text-ink">
          Discover
        </Link>{' '}
        <span className="mx-1">/</span>{' '}
        <span className="capitalize">{prediction.category} Prediction</span>
      </nav>

      <div className="mt-3 rounded-card border border-line bg-panel p-6">
        <PredictionCard
          prediction={prediction}
          participation={participation}
          userVoteOptionId={userVoteOptionId}
          isAuthenticated={!!user}
          path={path}
          commentCount={messages.length}
          matchContext={
            match
              ? {
                  homeTeam: match.homeTeam,
                  awayTeam: match.awayTeam,
                  competitionName:
                    SUPPORTED_COMPETITIONS.find((c) => c.code === prediction.competitionCode)?.name ??
                    match.competition?.name ??
                    'Football',
                  kickoff: match.utcDate,
                }
              : undefined
          }
        />
        <p className="mt-4 border-t border-line pt-4 text-xs text-muted">
          <span className="font-semibold text-ink">Resolution:</span> {prediction.resolutionCriteria}
          {displayStatus !== 'resolved' && displayStatus !== 'voided' && (
            <> Closes {new Date(prediction.closesAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.</>
          )}
        </p>
      </div>

      {otherPredictions.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted/70">Related predictions</h2>
          <div className="divide-y divide-line rounded-card border border-line bg-panel px-4 py-1">
            {otherPredictions.map((p) => (
              <Link
                key={p.id}
                href={`/predictions/${p.id}`}
                className="block py-3 text-sm font-medium text-ink hover:text-accent first:pt-0 last:pb-0"
              >
                {p.title}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted/70">Discussion</h2>
        <div className="rounded-card border border-line bg-panel p-4" style={{ height: 480 }}>
          {roomId ? (
            <ChatRoom
              roomId={roomId}
              initialMessages={messages}
              isAuthenticated={!!user}
              predictionLabel={null}
              path={path}
              viewer={user && username ? { userId: user.id, username } : null}
            />
          ) : (
            <p className="text-sm text-muted">Discussion isn&apos;t available right now.</p>
          )}
        </div>
      </section>
    </div>
  )
}
