'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { submitVote } from '@/app/predictions/actions'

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

  if (!isOpen) return null

  function pick(optionId: number) {
    setError(null)
    if (!isAuthenticated) {
      // Guest selection is provisional — nothing is written until they
      // actually authenticate (see app/(auth)/actions.ts's applyPendingVote).
      router.push(`/signup?return=${encodeURIComponent(path)}&vote=${predictionId}:${optionId}`)
      return
    }
    startTransition(async () => {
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
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const selected = userVoteOptionId === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              disabled={pending}
              onClick={() => pick(opt.id)}
              className={`rounded-sm border px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${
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
      {isAuthenticated && userVoteOptionId !== null && (
        <p className="mt-2 text-xs text-muted">Saved — you can change this until it closes.</p>
      )}
    </div>
  )
}
