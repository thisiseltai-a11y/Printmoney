import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { User } from 'lucide-react'
import { getProfileByUsername, getForecastingRecord, getRecentResolvedPredictions } from '@/lib/userProfiles'
import { getCurrentUser } from '@/lib/supabase/server'
import { isFollowing } from '@/lib/following'
import FollowButton from '@/components/profile/FollowButton'
import { SITE_NAME } from '@/config/site'

export async function generateMetadata({ params }: { params: { username: string } }): Promise<Metadata> {
  const profile = await getProfileByUsername(params.username)
  if (!profile) return { title: `Profile: ${SITE_NAME}` }
  return {
    title: `${profile.username} — ${SITE_NAME}`,
    description: `${profile.username}'s football prediction record on ${SITE_NAME}.`,
    alternates: { canonical: `/u/${profile.username}` },
  }
}

export default async function ProfilePage({ params }: { params: { username: string } }) {
  const profile = await getProfileByUsername(params.username)
  if (!profile) notFound()

  const viewer = await getCurrentUser()
  const isOwnProfile = viewer?.id === profile.userId
  const [record, recent, viewerIsFollowing] = await Promise.all([
    getForecastingRecord(profile.userId),
    getRecentResolvedPredictions(profile.userId, 10),
    viewer && !isOwnProfile ? isFollowing(viewer.id, profile.userId) : Promise.resolve(false),
  ])

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-raised">
          <User className="h-8 w-8 text-muted" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="font-grotesk text-2xl font-semibold text-ink">{profile.username}</h1>
          {profile.favoriteTeamName && <p className="text-sm text-muted">Fan of {profile.favoriteTeamName}</p>}
          <p className="text-xs text-muted/70">
            Joined {new Date(profile.createdAt).toLocaleDateString([], { month: 'long', year: 'numeric' })}
          </p>
        </div>
        {viewer && !isOwnProfile && <FollowButton username={profile.username} initiallyFollowing={viewerIsFollowing} />}
      </div>

      {profile.bio && <p className="mt-4 text-sm text-ink">{profile.bio}</p>}

      <div className="mt-6 grid grid-cols-3 gap-3">
        <div className="rounded-card border border-line bg-panel p-4 text-center">
          <p className="text-2xl font-bold text-ink">{record.resolved}</p>
          <p className="text-xs text-muted">Resolved</p>
        </div>
        <div className="rounded-card border border-line bg-panel p-4 text-center">
          <p className="text-2xl font-bold text-good">{record.correct}</p>
          <p className="text-xs text-muted">Correct</p>
        </div>
        <div className="rounded-card border border-line bg-panel p-4 text-center">
          <p className="text-2xl font-bold text-ink">{record.accuracyPct !== null ? `${record.accuracyPct}%` : '—'}</p>
          <p className="text-xs text-muted">Accuracy</p>
        </div>
      </div>
      {record.resolved > 0 && (
        <p className="mt-2 text-center text-xs text-muted/70">
          {record.accuracyPct}% accuracy — {record.correct} correct out of {record.resolved} resolved predictions.
        </p>
      )}

      <section className="mt-8">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted/70">Recent predictions</h2>
        {recent.length === 0 ? (
          <p className="rounded-card border border-line bg-panel px-4 py-8 text-center text-sm text-muted">
            No resolved predictions yet.
          </p>
        ) : (
          <div className="divide-y divide-line rounded-card border border-line bg-panel px-4 py-1">
            {recent.map((r) => (
              <Link
                key={r.predictionId}
                href={`/predictions/${r.predictionId}`}
                className="flex items-center justify-between gap-3 py-3 transition hover:bg-raised/50 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{r.title}</p>
                  <p className="text-xs text-muted">Picked: {r.yourChoice}</p>
                </div>
                <span className={`shrink-0 text-xs font-semibold ${r.correct ? 'text-good' : 'text-critical'}`}>
                  {r.correct ? 'Correct' : 'Incorrect'}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
