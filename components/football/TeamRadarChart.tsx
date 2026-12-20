'use client'

import { PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer } from 'recharts'
import type { RadarMetrics } from '@/lib/teamAnalytics'

export default function TeamRadarChart({ metrics }: { metrics: RadarMetrics }) {
  const data = [
    { axis: 'Attack', value: Math.round(metrics.attack) },
    { axis: 'Defense', value: Math.round(metrics.defense) },
    { axis: 'Form', value: Math.round(metrics.form) },
    { axis: 'Home form', value: Math.round(metrics.homeForm) },
    { axis: 'Away form', value: Math.round(metrics.awayForm) },
    { axis: 'Win rate', value: Math.round(metrics.winRate) },
  ]

  return (
    <div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data} outerRadius="75%">
            <PolarGrid stroke="#262C3D" />
            <PolarAngleAxis dataKey="axis" tick={{ fill: '#8891A5', fontSize: 11 }} />
            <Radar dataKey="value" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.25} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-1 text-center text-[11px] text-muted/70">
        Attack/Defense are this team&apos;s goals for/against ranked against its own competition this season — not an
        industry rating.
      </p>
    </div>
  )
}
