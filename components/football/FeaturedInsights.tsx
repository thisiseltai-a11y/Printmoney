'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import type { Insight } from '@/lib/insights'

export default function FeaturedInsights({ insights }: { insights: Insight[] }) {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (insights.length <= 1) return
    const id = setInterval(() => setIndex((i) => (i + 1) % insights.length), 7000)
    return () => clearInterval(id)
  }, [insights.length])

  if (insights.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">Not enough data yet for highlights.</p>
  }

  const insight = insights[index]

  return (
    <div>
      <Link href={`/teams/${insight.team.id}`} className="flex items-start gap-4 rounded-sm p-1 hover:bg-raised/40">
        {insight.team.crest ? (
          <Image src={insight.team.crest} alt="" width={48} height={48} className="h-12 w-12 shrink-0 object-contain" unoptimized />
        ) : (
          <div className="h-12 w-12 shrink-0 rounded-full bg-raised" />
        )}
        <div className="min-w-0">
          <p className="font-grotesk text-sm font-semibold text-ink">{insight.title}</p>
          <p className="mt-1 text-sm text-muted">{insight.body}</p>
        </div>
      </Link>

      {insights.length > 1 && (
        <div className="mt-4 flex justify-center gap-1.5">
          {insights.map((item, i) => (
            <button
              key={item.id}
              onClick={() => setIndex(i)}
              aria-label={`Show insight ${i + 1}`}
              className={`h-1.5 w-1.5 rounded-full transition ${i === index ? 'bg-accent' : 'bg-line'}`}
            />
          ))}
        </div>
      )}
    </div>
  )
}
