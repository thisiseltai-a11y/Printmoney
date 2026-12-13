import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = { title: 'Prize terms: Rokade' }

export default function PrizeTermsPage() {
  return (
    <div className="bg-bg">
      <main className="mx-auto max-w-2xl px-6 py-16 text-muted">
        <h1 className="font-grotesk text-3xl font-semibold text-ink">Prize terms</h1>
        <p className="mt-3 rounded-sm border border-lime/30 bg-lime/10 px-4 py-2 text-sm text-lime">
          Placeholder content — edit before launch.
        </p>

        <div className="mt-8 space-y-6 leading-relaxed">
          <Section title="Prize amount">
            $25 to the top eligible player in each week&apos;s arena. This amount is configurable and may change —
            the current amount will always be shown on the homepage and arena page.
          </Section>
          <Section title="No entry fee, no wagers">
            Entry to the weekly arena is always free. Rokade does not run any paid entry, wager, or betting feature
            anywhere on the site.
          </Section>
          <Section title="Eligibility">
            See the full eligibility criteria on the <Link href="/rules" className="text-lime underline">Rules</Link>{' '}
            page (account age, rated games played, no terms-of-service flags, 18+).
          </Section>
          <Section title="Pending → confirmed">
            A winner shows as &quot;pending&quot; for 7 days after the arena ends, to allow time for a review, then
            moves to &quot;confirmed.&quot;
          </Section>
          <Section title="Payout method">
            Prizes are paid out manually by Rokade. Payout method and timing details will be published here before
            launch.
          </Section>
        </div>
      </main>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 font-grotesk text-lg font-semibold text-ink">{title}</h2>
      <p>{children}</p>
    </section>
  )
}
