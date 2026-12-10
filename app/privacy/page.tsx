import type { Metadata } from 'next'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'

export const metadata: Metadata = {
  title: 'Rokade Privacy Policy',
  description: 'How Rokade collects, uses, and protects your information.',
}

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <main className="mx-auto max-w-2xl px-6 py-16 text-muted">
        <h1 className="font-grotesk text-3xl font-semibold text-ink">Privacy Policy</h1>
        <p className="mt-2 font-mono text-xs text-muted">Last updated {new Date().toLocaleDateString()}</p>

        <div className="mt-8 space-y-6 leading-relaxed">
          <Section title="What we collect">
            Joining the waitlist stores your name, email, phone number, chess level, and (if you share it) your
            nearest city. That&apos;s it. There are no accounts, passwords, or payment details anywhere on this
            site.
          </Section>
          <Section title="How we use it">
            We use your email and phone number to send a one-time confirmation and, later, updates about chess
            nights near you. We use city and skill-level information in aggregate to decide where to pitch a bar
            first and how to group players once nights start.
          </Section>
          <Section title="Sharing">
            We don&apos;t sell or share your information with anyone outside Rokade.
          </Section>
          <Section title="Data retention">
            We keep waitlist entries until a night launches in your area or you ask us to remove you. Contact us to
            request deletion at any time.
          </Section>
          <Section title="Contact">Questions about this policy? Reach us at hello@rokadechess.com.</Section>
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
