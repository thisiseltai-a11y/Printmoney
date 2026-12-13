import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Rules: Rokade' }

export default function RulesPage() {
  return (
    <div className="bg-bg">
      <main className="mx-auto max-w-2xl px-6 py-16 text-muted">
        <h1 className="font-grotesk text-3xl font-semibold text-ink">Rules</h1>
        <p className="mt-3 rounded-sm border border-lime/30 bg-lime/10 px-4 py-2 text-sm text-lime">
          Placeholder content — edit before launch.
        </p>

        <div className="mt-8 space-y-6 leading-relaxed">
          <Section title="How the arena works">
            Every week, Rokade runs one Lichess arena tournament open to anyone who logs in with Lichess. Entry is
            always free. Play as many games as you want during the arena window — your Lichess arena score becomes
            your Rokade points for that week.
          </Section>
          <Section title="Eligibility">
            To be eligible for the weekly prize, your Lichess account needs to meet a few minimums: a minimum
            account age, a minimum number of rated games played, and no active marks against your account for
            terms-of-service violations. These thresholds are configurable and will be published here.
          </Section>
          <Section title="How the winner is picked">
            The top-scoring eligible player in the arena wins. If the top finisher isn&apos;t eligible, the next
            eligible player in the standings wins instead.
          </Section>
          <Section title="Prize payout">
            The winner is shown as &quot;pending&quot; for 7 days after the arena ends, then &quot;confirmed&quot;
            once a final review is done. Prizes are paid out manually — payout method details will be published
            here.
          </Section>
          <Section title="18+">
            You must be 18 or older to be eligible for a cash prize. Entry to play is always free regardless of
            age; the prize-eligibility age requirement is separate.
          </Section>
          <Section title="Reporting cheating">
            If you believe someone cheated in an arena, use the &quot;Report a game&quot; option (coming soon) with
            a link to the game and a short reason. Reports are reviewed before any prize is confirmed.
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
