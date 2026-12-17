import Link from 'next/link'
import Image from 'next/image'
import type { StandingRow } from '@/lib/footballData'

export default function StandingsTable({ rows }: { rows: StandingRow[] }) {
  if (rows.length === 0) {
    return <p className="py-6 text-center text-sm text-muted">No standings to show right now.</p>
  }

  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs uppercase tracking-wide text-muted/70">
          <th className="w-8 pb-2 font-medium">#</th>
          <th className="pb-2 font-medium">Team</th>
          <th className="w-8 pb-2 text-center font-medium">P</th>
          <th className="w-8 pb-2 text-center font-medium">GD</th>
          <th className="w-10 pb-2 text-right font-medium">Pts</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((row) => (
          <tr key={row.team.id} className="group">
            <td className="py-2 text-muted">{row.position}</td>
            <td className="py-2">
              <Link href={`/teams/${row.team.id}`} className="flex items-center gap-2 text-ink group-hover:text-accent">
                {row.team.crest ? (
                  <Image src={row.team.crest} alt="" width={18} height={18} className="h-[18px] w-[18px] object-contain" unoptimized />
                ) : (
                  <div className="h-[18px] w-[18px] rounded-full bg-raised" />
                )}
                <span className="truncate">{row.team.name}</span>
              </Link>
            </td>
            <td className="py-2 text-center text-muted">{row.playedGames}</td>
            <td className="py-2 text-center text-muted">{row.goalDifference}</td>
            <td className="py-2 text-right font-semibold text-ink">{row.points}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
