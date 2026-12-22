'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import type { Category } from '@/lib/categories'

export default function DirectoryFilters({ categories }: { categories: Category[] }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [zip, setZip] = useState(searchParams.get('zip') ?? '')
  const activeCategory = searchParams.get('category') ?? ''

  function pushParams(next: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString())
    for (const [key, value] of Object.entries(next)) {
      if (value) params.set(key, value)
      else params.delete(key)
    }
    router.push(`/cleaners${params.toString() ? `?${params.toString()}` : ''}`)
  }

  return (
    <div className="space-y-3">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          pushParams({ zip: zip.replace(/[^0-9]/g, '') || null })
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          inputMode="numeric"
          maxLength={5}
          value={zip}
          onChange={(e) => setZip(e.target.value.replace(/[^0-9]/g, ''))}
          placeholder="Filter by ZIP code"
          className="field-input max-w-xs"
        />
        <button type="submit" className="rounded-sm border border-line px-4 text-sm font-medium text-ink hover:border-accent/50">
          Apply
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => pushParams({ category: null })}
          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
            !activeCategory ? 'border-accent bg-accentSoft text-accent' : 'border-line text-muted hover:text-ink'
          }`}
        >
          All services
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => pushParams({ category: c.key })}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              activeCategory === c.key ? 'border-accent bg-accentSoft text-accent' : 'border-line text-muted hover:text-ink'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>
    </div>
  )
}
