import type { Metadata } from 'next'
import { SITE_NAME, SITE_CONTACT_EMAIL } from '@/config/site'

export const metadata: Metadata = {
  title: `${SITE_NAME} Community Guidelines`,
  description: `How to use ${SITE_NAME} respectfully and safely.`,
}

export default function CommunityGuidelinesPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-muted">
      <h1 className="font-grotesk text-3xl font-semibold text-ink">Community Guidelines</h1>
      <p className="mt-2 font-mono text-xs text-muted">Last updated {new Date().toLocaleDateString()}</p>
      <p className="mt-3 rounded-sm border border-amber-400/40 bg-amber-50 px-3 py-2 text-xs text-amber-800">
        Draft for legal review — written to be accurate about how {SITE_NAME} actually works today, not yet reviewed
        by an attorney. Don&apos;t treat this as final legal language.
      </p>

      <div className="mt-8 space-y-6 leading-relaxed">
        <Section title="Be honest">
          Post a real request only if you genuinely want quotes, and only run a business listing you actually
          operate. Fake requests and fake listings waste real people&apos;s time and get removed.
        </Section>
        <Section title="Verify before you hire">
          {SITE_NAME} doesn&apos;t run background checks, verify licensing or insurance, or supervise any work. A
          &quot;verified&quot; badge means we&apos;ve confirmed basic business details, not that we vouch for the
          quality or safety of the work. Ask for references, insurance, and licensing directly, and trust your own
          judgment before letting anyone into your home.
        </Section>
        <Section title="Communicate respectfully">
          Messages between a customer and a business should stay on-topic and professional. Harassment, threats,
          hate speech, or repeated unwanted contact after someone asks you to stop are not allowed.
        </Section>
        <Section title="No circumventing the platform">
          Don&apos;t use messaging to immediately push the other person to a different app before a legitimate
          conversation has happened, and don&apos;t attempt to create multiple accounts to get around a business&apos;s
          free conversation limit.
        </Section>
        <Section title="Report and block">
          Every conversation has a Report and a Block option. Reporting flags the conversation for our review and
          doesn&apos;t notify the other person. Blocking immediately stops that person from starting a new
          conversation with you or sending you further messages; you can undo a block from your account page at any
          time.
        </Section>
        <Section title="What happens when you report">
          We review reports and, depending on severity, may warn, suspend, or permanently remove an account or
          listing. We don&apos;t promise a specific outcome or timeline for any individual report.
        </Section>
        <Section title="Contact">
          Something urgent or safety-related? Reach us at {SITE_CONTACT_EMAIL}. For anything involving immediate
          danger, contact local law enforcement first.
        </Section>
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
