import type { Metadata } from 'next'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'

export const metadata: Metadata = {
  title: 'Terms of Service — Rokade',
  description: 'Terms governing use of Rokade.',
}

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <main className="mx-auto max-w-2xl px-6 py-16 text-muted">
        <h1 className="font-grotesk text-3xl font-semibold text-ink">Terms of Service</h1>
        <p className="mt-2 font-mono text-xs text-muted">Last updated {new Date().toLocaleDateString()}</p>

        <div className="mt-8 space-y-6 leading-relaxed">
          <Section title="The site">
            Rokade is a coming-soon site collecting interest in chess nights at bars and kava bars across South
            Florida, and in free online chess lessons. Joining the waitlist doesn&apos;t guarantee a night happens
            in your area — we&apos;re using signups to decide where to go first.
          </Section>
          <Section title="Independent brand">
            Rokade is an independent, working brand. It is not affiliated with, endorsed by, or connected to
            Chess.com, ChessUp, ChessBar, or any other chess platform, brand, or venue. It is also not affiliated
            with any specific bar or kava bar unless and until a partnership is announced.
          </Section>
          <Section title="Acceptable use">
            Don&apos;t use the waitlist form to submit false information or spam it with repeated signups.
          </Section>
          <Section title="Contact">Questions? Reach us at hello@rokadechess.com.</Section>
        </div>
      </main>
      <Footer />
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
