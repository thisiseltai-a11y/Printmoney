'use client'

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { TrendPoint } from '@/lib/teamAnalytics'

function TrendTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number; dataKey: string }[]; label?: string }) {
  if (!active || !payload?.length) return null
  const scored = payload.find((p) => p.dataKey === 'goalsFor')?.value ?? 0
  const conceded = payload.find((p) => p.dataKey === 'goalsAgainst')?.value ?? 0
  return (
    <div className="rounded-sm border border-line bg-raised px-3 py-2 text-xs shadow-card">
      <p className="font-medium text-ink">vs {label}</p>
      <p className="text-accent">Scored {scored}</p>
      <p className="text-chartRed">Conceded {conceded}</p>
    </div>
  )
}

export default function PerformanceTrendChart({ points }: { points: TrendPoint[] }) {
  if (points.length === 0) {
    return <p className="py-10 text-center text-sm text-muted">Not enough recent matches to chart yet.</p>
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
          <XAxis dataKey="label" tick={{ fill: '#8891A5', fontSize: 11 }} axisLine={{ stroke: '#262C3D' }} tickLine={false} />
          <YAxis tick={{ fill: '#8891A5', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip content={<TrendTooltip />} cursor={{ stroke: '#262C3D' }} />
          <Line type="monotone" dataKey="goalsFor" name="Goals scored" stroke="#3B82F6" strokeWidth={2} dot={{ r: 3, fill: '#3B82F6' }} />
          <Line type="monotone" dataKey="goalsAgainst" name="Goals conceded" stroke="#eb6263" strokeWidth={2} dot={{ r: 3, fill: '#eb6263' }} />
        </LineChart>
      </ResponsiveContainer>
      <div className="mt-2 flex items-center justify-center gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-accent" /> Goals scored
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-chartRed" /> Goals conceded
        </span>
      </div>
    </div>
  )
}
