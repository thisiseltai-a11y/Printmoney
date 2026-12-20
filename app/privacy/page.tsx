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

      <div className="mt-8 space-y-6 leading-relaxed">
        <Section title="What we collect">
          Browsing scores and standings requires nothing from you. If you create an account, we store your email
          address and a securely hashed password (via Supabase Auth) — we never see or store your password in plain
          text.
        </Section>
        <Section title="How we use it">
          Your email is used to sign you in and, if we ever add a paid tier, to manage that subscription — no
          billing or payment collection exists yet.
        </Section>
        <Section title="Analytics &amp; advertising">
          We use a first-party, anonymous visitor identifier (a cookie, not tied to your name or email) to understand
          how people find and use {SITE_NAME}, including which pages are visited and which ad campaign, if any,
          brought you here. We also use Meta&apos;s Pixel to measure the performance of our own Facebook and
          Instagram ads. None of this includes your password, precise location, or the content of your private
          messages.
        </Section>
        <Section title="Sharing">We don&apos;t sell or share your information with anyone outside {SITE_NAME}.</Section>
        <Section title="Data retention">
          Account data is kept until you ask us to delete it. Contact us to request deletion at any time.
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
