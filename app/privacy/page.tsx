import type { Metadata } from 'next'
import { SITE_NAME, SITE_CONTACT_EMAIL } from '@/config/site'

export const metadata: Metadata = {
  title: `${SITE_NAME} Privacy Policy`,
  description: `How ${SITE_NAME} collects, uses, and protects your information.`,
}

export default function PrivacyPolicy() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-muted">
      <h1 className="font-grotesk text-3xl font-semibold text-ink">Privacy Policy</h1>
      <p className="mt-2 font-mono text-xs text-muted">Last updated {new Date().toLocaleDateString()}</p>
      <p className="mt-3 rounded-sm border border-amber-400/40 bg-amber-50 px-3 py-2 text-xs text-amber-800">
        Draft for legal review — written to be accurate about how {SITE_NAME} actually works today, not yet reviewed
        by an attorney. Don&apos;t treat this as final legal language.
      </p>

      <div className="mt-8 space-y-6 leading-relaxed">
        <Section title="What we collect">
          Browsing the directory and opportunity feed requires nothing from you. If you create an account, we store
          your email address and a securely hashed password (via Supabase Auth) — we never see or store your
          password in plain text. Posting a request stores the details you provide (service, ZIP code, property
          details, budget, your message) and, for businesses, your business profile and the ZIP codes you serve. We
          resolve a ZIP code to an approximate location for distance-based matching and sorting — we don&apos;t
          collect your precise GPS location.
        </Section>
        <Section title="Messaging">
          Messages between a customer and a business are stored so both sides can see the conversation, and are only
          readable by the two participants in it. We don&apos;t read your messages except to investigate a report of
          abuse or at your request for support.
        </Section>
        <Section title="How we use it">
          Your email is used to sign you in, to notify you about activity on your requests or conversations, and, for
          businesses on a paid plan, to manage that plan. Request and business-profile details are shown to the
          other side of the marketplace so a match can happen — a request is visible to businesses that could serve
          it, and a business&apos;s profile is visible to customers browsing the directory.
        </Section>
        <Section title="Analytics &amp; advertising">
          We use a first-party, anonymous visitor identifier (a cookie, not tied to your name or email) to
          understand how people find and use {SITE_NAME}, including which pages are visited and which ad campaign,
          if any, brought you here. We also use Meta&apos;s Pixel to measure the performance of our own Facebook and
          Instagram ads. None of this includes your password or the content of your private messages.
        </Section>
        <Section title="Sharing">
          We don&apos;t sell your information. We share a request&apos;s details with matching businesses, and a
          business&apos;s listed profile with the public directory, because that&apos;s the point of the service —
          we don&apos;t share anything with outside advertisers or data brokers.
        </Section>
        <Section title="Data retention">
          Account, request, and message data is kept until you ask us to delete it. Contact us to request deletion
          at any time.
        </Section>
        <Section title="Contact">Questions about this policy? Reach us at {SITE_CONTACT_EMAIL}.</Section>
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
