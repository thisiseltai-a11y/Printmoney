'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

export interface InsightLine {
  label: string
  value: string
}

// A compact, collapsed-by-default panel for real, verifiable historical
// context (season record, recent form, head-to-head) on a match-winner
// prediction — never a model-derived probability, and always labeled with
// a real sample size so a reader can judge how much to weigh it. The
// disclaimer is fixed copy, not conditional, per "never present historical
// frequency as a guaranteed future probability."
export default function MatchInsight({ lines, sampleNote }: { lines: InsightLine[]; sampleNote: string }) {
  const [open, setOpen] = useState(false)
  if (lines.length === 0) return null

  return (
    <div className="mt-2 border-t border-line pt-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 text-xs font-semibold text-accent"
        aria-expanded={open}
      >
        <span>📊 BackYourTake Insight</span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="mt-1.5 space-y-1">
          {lines.map((line) => (
            <p key={line.label} className="text-xs text-muted">
              <span className="font-medium text-ink">{line.label}:</span> {line.value}
            </p>
          ))}
          <p className="pt-1 text-[11px] italic text-muted/70">
            {sampleNote} Historical trends, not a guarantee of the outcome.
          </p>
        </div>
      )}
    </div>
  )
}
