'use client'

import { useRouter } from 'next/navigation'
import { useOptimistic, useState, useTransition } from 'react'
import { submitVote } from '@/app/predictions/actions'
import { sendTrackingBeacon } from '@/lib/trackClient'

export interface VoteOption {
  id: number
  label: string
}

export default function VoteButtons({
  predictionId,
  options,
  isOpen,
  isAuthenticated,
  userVoteOptionId,
  path,
}: {
  predictionId: number
  options: VoteOption[]
  isOpen: boolean
  isAuthenticated: boolean
  userVoteOptionId: number | null
  // The current page's path, so a guest's redirect through signup/login
  // lands back here, and so a logged-in vote revalidates this exact page.
  path: string
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  // Shows the pick immediately on click — the actual round trip (auth check,
  // write, page revalidation) still has to happen, but the user shouldn't
  // have to wait for it to see their tap register. Reverts automatically if
  // the server action's optimistic value doesn't match the real result.
  const [optimisticVoteOptionId, setOptimisticVoteOptionId] = useOptimistic(userVoteOptionId)

  if (!isOpen) return null

  function pick(optionId: number) {
    setError(null)
    sendTrackingBeacon({ type: 'prediction_selected', path })
    if (!isAuthenticated) {
      // Guest selection is provisional — nothing is written until they
      // actually authenticate (see app/(auth)/actions.ts's applyPendingVote).
      router.push(`/signup?return=${encodeURIComponent(path)}&vote=${predictionId}:${optionId}`)
      return
    }
    startTransition(async () => {
      setOptimisticVoteOptionId(optionId)
      const result = await submitVote(predictionId, optionId, path)
      if (!result.ok) {
        setError(
          result.reason === 'closed'
            ? 'This prediction has closed.'
            : result.reason === 'not_authenticated'
              ? 'Please sign in again.'
              : 'Something went wrong — try again.'
        )
      }
    })
  }

  return (
    <div>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((opt) => {
          const selected = optimisticVoteOptionId === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => pick(opt.id)}
              className={`truncate rounded-sm border px-1.5 py-2 text-xs font-semibold transition sm:px-3 sm:text-sm ${
                selected
                  ? 'border-accent bg-accent text-bg'
                  : 'border-line bg-raised text-ink hover:border-accent/50'
              }`}
            >
              {selected ? '✓ ' : ''}
              {opt.label}
            </button>
          )
        })}
      </div>
      {error && <p className="mt-2 text-xs text-critical">{error}</p>}
      {isAuthenticated && optimisticVoteOptionId !== null && !error && (
        <p className="mt-2 text-xs text-muted">{pending ? 'Saving…' : 'Saved — you can change this until it closes.'}</p>
      )}
    </div>
  )
}
