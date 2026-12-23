'use client'

import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { DailyPoint } from '@/lib/adminAnalytics'
import { BRAND_COLORS } from '@/config/site'

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number; dataKey: string }[]; label?: string }) {
  if (!active || !payload?.length) return null
  const visitors = payload.find((p) => p.dataKey === 'visitors')?.value ?? 0
  const pageviews = payload.find((p) => p.dataKey === 'pageviews')?.value ?? 0
  return (
    <div className="rounded-sm border border-line bg-raised px-3 py-2 text-xs shadow-card">
      <p className="font-medium text-ink">{label}</p>
      <p className="text-accent">{visitors} visitors</p>
      <p className="text-muted">{pageviews} page views</p>
    </div>
  )
}

export default function VisitorChart({ points }: { points: DailyPoint[] }) {
  if (points.length === 0) {
    return <p className="py-10 text-center text-sm text-muted">No tracked visits in this range yet.</p>
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
          <XAxis dataKey="day" tick={{ fill: '#8891A5', fontSize: 11 }} axisLine={{ stroke: '#262C3D' }} tickLine={false} />
          <YAxis tick={{ fill: '#8891A5', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#262C3D' }} />
          <Area type="monotone" dataKey="visitors" stroke={BRAND_COLORS.primary} fill={BRAND_COLORS.primary} fillOpacity={0.15} strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
