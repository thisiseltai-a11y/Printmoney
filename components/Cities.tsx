import { SOUTH_FLORIDA_CITIES } from '@/lib/cities'

export default function Cities() {
  return (
    <section className="border-y border-line bg-panel/40">
      <div className="mx-auto max-w-6xl px-6 py-16 text-center">
        <h2 className="font-grotesk text-2xl font-semibold tracking-tight text-ink">Where we&apos;re starting</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          Tell us where you are — it&apos;s how we decide which bar gets pitched first.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {SOUTH_FLORIDA_CITIES.map((city) => (
            <span
              key={city}
              className="rounded-full border border-line bg-raised px-4 py-2 text-sm text-muted"
            >
              {city}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
