import type { Metadata } from 'next'
import { PRIZE_MIN_ACCOUNT_AGE_DAYS, PRIZE_MIN_RATED_GAMES, PRIZE_PENDING_REVIEW_DAYS } from '@/config/site'

export const metadata: Metadata = { title: 'Rules: Rokade' }

export default function RulesPage() {
  return (
    <div className="bg-bg">
      <main className="mx-auto max-w-2xl px-6 py-16 text-muted">
        <h1 className="font-grotesk text-3xl font-semibold text-ink">Rules</h1>
        <p className="mt-3 rounded-sm border border-lime/30 bg-lime/10 px-4 py-2 text-sm text-lime">
          Placeholder content. Edit before launch.
        </p>

        <div className="mt-8 space-y-6 leading-relaxed">
          <Section title="How the arena works">
            Every week, Rokade runs one Lichess arena tournament open to anyone who logs in with Lichess. Entry is
            always free. Play as many games as you want during the arena window. Your Lichess arena score becomes
            your Rokade points for that week.
          </Section>
          <Section title="Eligibility">
            To be eligible for the weekly prize, your Lichess account needs: to be at least{' '}
            {PRIZE_MIN_ACCOUNT_AGE_DAYS} days old, to have played at least {PRIZE_MIN_RATED_GAMES} rated games, and
            to have no active Lichess terms-of-service violation mark or account closure. These are checked
            automatically against your public Lichess profile. These thresholds are configurable and may change.
          </Section>
          <Section title="How the winner is picked">
            The top-scoring eligible player in the arena wins. If the top finisher isn&apos;t eligible, the next
            eligible player in the standings wins instead. If nobody in the arena is eligible, no prize is awarded
            that week.
          </Section>
          <Section title="Prize payout">
            The winner is shown as &quot;pending&quot; for {PRIZE_PENDING_REVIEW_DAYS} days after the arena ends,
            then &quot;confirmed.&quot; There&apos;s no automated review tooling yet, so &quot;confirmed&quot;
            currently just means that window has passed, not that a human has signed off. Prizes are paid out
            manually by Rokade, by directly contacting the winner. Payout method details will be published here.
          </Section>
          <Section title="18+">
            You must be 18 or older to be eligible for a cash prize. Entry to play is always free regardless of
            age. There&apos;s no automated age check on the site — age (and identity) are confirmed as part of the
            manual payout process when Rokade contacts the winner.
          </Section>
          <Section title="Reporting cheating">
            There&apos;s no in-app reporting tool yet. If you believe someone cheated in an arena, use the{' '}
            <a href="/contact" className="text-lime underline">
              Contact
            </a>{' '}
            page with a link to the game and a short reason before the prize is paid out.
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
