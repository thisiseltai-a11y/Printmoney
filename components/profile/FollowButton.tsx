'use client'

import { useState, useTransition } from 'react'
import { toggleFollow } from '@/app/u/[username]/actions'

export default function FollowButton({ username, initiallyFollowing }: { username: string; initiallyFollowing: boolean }) {
  const [following, setFollowing] = useState(initiallyFollowing)
  const [pending, startTransition] = useTransition()

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          const result = await toggleFollow(username)
          if (result.ok) setFollowing(result.following)
        })
      }}
      className={`shrink-0 rounded-sm px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${
        following
          ? 'border border-line bg-raised text-ink hover:border-critical/50'
          : 'bg-accent text-bg hover:opacity-90'
      }`}
    >
      {following ? 'Following' : 'Follow'}
    </button>
  )
}
