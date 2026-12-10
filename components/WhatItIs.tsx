import { Beer, GraduationCap } from 'lucide-react'

export default function WhatItIs() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-20">
      <h2 className="font-grotesk text-3xl font-semibold tracking-tight text-ink">Two things, one board</h2>
      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <div className="card-lift rounded-card border border-line bg-panel p-6">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-amber/10">
            <Beer className="h-5 w-5 text-amber" />
          </div>
          <h3 className="font-grotesk text-lg font-semibold text-ink">Chess nights at bars</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Regular chess nights at bars and kava bars around South Florida — boards out, drinks flowing, no
            tournament pressure. Show up solo or bring a friend; there&apos;s always someone to play.
          </p>
        </div>
        <div className="card-lift rounded-card border border-line bg-panel p-6">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-amber/10">
            <GraduationCap className="h-5 w-5 text-amber" />
          </div>
          <h3 className="font-grotesk text-lg font-semibold text-ink">Free online lessons</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Never played, or haven&apos;t since you were a kid? Free lessons online get you comfortable with the
            board before your first night out — no pressure to be good, just to not be lost.
          </p>
        </div>
      </div>
    </section>
  )
}
