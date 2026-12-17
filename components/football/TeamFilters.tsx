'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

export interface FilterCompetition {
  id: number
  name: string
}

export default function TeamFilters({ competitions }: { competitions: FilterCompetition[] }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  function update(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (value) params.set(key, value)
    else params.delete(key)
    router.push(`${pathname}?${params.toString()}`)
  }

  const competition = searchParams.get('competition') ?? ''
  const venue = searchParams.get('venue') ?? ''

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted">Filters</span>
      <select
        value={competition}
        onChange={(e) => update('competition', e.target.value)}
        className="rounded-md border border-line bg-raised px-3 py-1.5 text-sm text-ink"
      >
        <option value="">All competitions</option>
        {competitions.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>

      <select
        value={venue}
        onChange={(e) => update('venue', e.target.value)}
        className="rounded-md border border-line bg-raised px-3 py-1.5 text-sm text-ink"
      >
        <option value="">Home &amp; away</option>
        <option value="home">Home only</option>
        <option value="away">Away only</option>
      </select>
    </div>
  )
}
