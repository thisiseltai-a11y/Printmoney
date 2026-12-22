import type { Metadata } from 'next'
import { SITE_NAME, SITE_CONTACT_EMAIL, LAUNCH_MARKET_NAME } from '@/config/site'

export const metadata: Metadata = {
  title: `${SITE_NAME} Terms of Service`,
  description: `Terms governing use of ${SITE_NAME}.`,
}

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-muted">
      <h1 className="font-grotesk text-3xl font-semibold text-ink">Terms of Service</h1>
      <p className="mt-2 font-mono text-xs text-muted">Last updated {new Date().toLocaleDateString()}</p>
      <p className="mt-3 rounded-sm border border-amber-400/40 bg-amber-50 px-3 py-2 text-xs text-amber-800">
        Draft for legal review — written to be accurate about how {SITE_NAME} actually works today, not yet reviewed
        by an attorney. Don&apos;t treat this as final legal language.
      </p>

      <div className="mt-8 space-y-6 leading-relaxed">
        <Section title="The site">
          {SITE_NAME} is a free directory and request board connecting people who need {' '}
          {LAUNCH_MARKET_NAME} cleaning done with independent cleaning businesses. Posting a request and browsing
          the directory are free. Businesses get a limited number of free customer conversations each month and can
          pay to unlock more — we are not a lead-generation agency, we don&apos;t sell or resell your contact
          information, and we don&apos;t guarantee that any request results in a quote or a completed job.
        </Section>
        <Section title="Independent businesses">
          Every business listed is an independent company, not an employee or contractor of {SITE_NAME}. We don&apos;t
          perform background checks, verify licensing or insurance, or supervise the work performed. You&apos;re
          responsible for vetting any business you choose to hire, and any business is responsible for vetting any
          customer it chooses to work with.
        </Section>
        <Section title="Accounts">
          One account can act as both a customer and a business. You&apos;re responsible for keeping your login
          credentials secure and for the accuracy of what you post. Don&apos;t post a request you don&apos;t
          genuinely intend to have fulfilled, and don&apos;t create a business profile for a business you don&apos;t
          operate.
        </Section>
        <Section title="Payments">
          Paid business plans are described on our{' '}
          <a href="/pricing" className="text-accent hover:underline">
            pricing page
          </a>
          . Online billing is not yet live; any paid plan is currently arranged directly with us. We never process
          payment for the cleaning job itself — that&apos;s handled directly between you and the business.
        </Section>
        <Section title="Acceptable use">
          Don&apos;t scrape or abuse the site, post fraudulent or spam requests or business listings, harass another
          user through our messaging, or attempt to bypass a business&apos;s conversation allowance. We can suspend
          or remove an account or listing that violates these terms or our{' '}
          <a href="/community-guidelines" className="text-accent hover:underline">
            community guidelines
          </a>
          .
        </Section>
        <Section title="No warranty">
          {SITE_NAME} is provided &quot;as is.&quot; We don&apos;t guarantee the accuracy of any listing, request, or
          message, and we aren&apos;t a party to any agreement between a customer and a business.
        </Section>
        <Section title="Contact">Questions? Reach us at {SITE_CONTACT_EMAIL}.</Section>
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
