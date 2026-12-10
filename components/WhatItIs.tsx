import { Beer } from 'lucide-react'

export default function WhatItIs() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-20">
      <h2 className="font-grotesk text-3xl font-semibold tracking-tight text-ink">What it is</h2>
      <div className="mt-8 max-w-xl card-lift rounded-card border border-line bg-panel p-6">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-amber/10">
          <Beer className="h-5 w-5 text-amber" />
        </div>
        <h3 className="font-grotesk text-lg font-semibold text-ink">Chess nights at bars</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Regular chess nights at bars and kava bars around South Florida: boards out, drinks flowing, no
          tournament pressure. Show up solo or bring a friend; there&apos;s always someone to play.
        </p>
      </div>
    </section>
  )
}
