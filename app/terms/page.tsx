import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'SharpEdge Terms of Service',
  description: 'Terms governing use of SharpEdge.',
}

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-muted">
      <h1 className="font-grotesk text-3xl font-semibold text-ink">Terms of Service</h1>
      <p className="mt-2 font-mono text-xs text-muted">Last updated {new Date().toLocaleDateString()}</p>

      <div className="mt-8 space-y-6 leading-relaxed">
        <Section title="The site">
          SharpEdge shows live scores, standings and fixtures sourced from third-party football data providers
          (currently football-data.org). We don&apos;t guarantee the accuracy or timeliness of any score, stat, or
          fixture shown — always check an official source before relying on it.
        </Section>
        <Section title="Accounts">
          Creating an account is optional for browsing scores and standings. If you sign up, you&apos;re
          responsible for keeping your login credentials secure. No payment or billing is collected at this time.
        </Section>
        <Section title="Independent brand">
          SharpEdge is an independent project and is not affiliated with, endorsed by, or connected to any league,
          club, competition, or broadcaster referenced on the site.
        </Section>
        <Section title="Acceptable use">
          Don&apos;t attempt to scrape, abuse, or overload the site or its underlying data sources, and don&apos;t
          create an account using false information.
        </Section>
        <Section title="Contact">Questions? Reach us at hello@rokadechess.com.</Section>
      </div>
    </main>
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
