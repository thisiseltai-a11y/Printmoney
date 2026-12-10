import Link from 'next/link'
import { ArrowRight, MapPin } from 'lucide-react'
import Chessboard from './Chessboard'

export default function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div className="ambient-glow" />
      <div className="relative mx-auto grid max-w-6xl gap-14 px-6 py-16 sm:py-24 lg:grid-cols-2 lg:items-center">
        <div>
          <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-3 py-1 font-mono text-xs uppercase tracking-wider text-amber">
            <MapPin className="h-3.5 w-3.5" />
            South Florida
          </span>
          <h1 className="font-grotesk text-4xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-5xl">
            Chess night is coming <span className="text-amber">to a bar near you.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted">
            Rokade is bringing chess nights to bars and kava bars across South Florida — plus free online lessons
            if you want to get better before you show up. Join the list and we&apos;ll let you know the moment a
            night lands near you.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="#waitlist"
              className="flex items-center gap-2 rounded-sm bg-amber px-7 py-4 font-semibold text-bg transition hover:opacity-90 active:scale-[0.98]"
            >
              Join the list
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
        <div className="flex justify-center lg:justify-end">
          <Chessboard className="w-full max-w-sm" />
        </div>
      </div>
    </section>
  )
}
