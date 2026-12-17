'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

export interface MatchupTeamOption {
  id: number
  name: string
}

export default function MatchupTeamPicker({ teams }: { teams: MatchupTeamOption[] }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  function update(key: 'home' | 'away', value: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (value) params.set(key, value)
    else params.delete(key)
    router.push(`${pathname}?${params.toString()}`)
  }

  const home = searchParams.get('home') ?? ''
  const away = searchParams.get('away') ?? ''

  return (
    <div className="flex flex-wrap items-center gap-3">
      <select
        value={home}
        onChange={(e) => update('home', e.target.value)}
        className="rounded-md border border-line bg-raised px-3 py-1.5 text-sm text-ink"
      >
        <option value="">Select home team</option>
        {teams.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      <span className="text-sm text-muted">vs</span>
      <select
        value={away}
        onChange={(e) => update('away', e.target.value)}
        className="rounded-md border border-line bg-raised px-3 py-1.5 text-sm text-ink"
      >
        <option value="">Select away team</option>
        {teams.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
    </div>
  )
}
