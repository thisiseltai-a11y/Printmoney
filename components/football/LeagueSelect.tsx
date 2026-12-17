'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

export default function LeagueSelect({
  competitions,
  paramName = 'league',
}: {
  competitions: { code: string; name: string }[]
  paramName?: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const current = searchParams.get(paramName) ?? competitions[0]?.code ?? ''

  function update(value: string) {
    const params = new URLSearchParams(searchParams.toString())
    params.set(paramName, value)
    router.push(`${pathname}?${params.toString()}`)
  }

  return (
    <select
      value={current}
      onChange={(e) => update(e.target.value)}
      className="rounded-md border border-line bg-raised px-3 py-1.5 text-sm text-ink"
    >
      {competitions.map((c) => (
        <option key={c.code} value={c.code}>
          {c.name}
        </option>
      ))}
    </select>
  )
}
