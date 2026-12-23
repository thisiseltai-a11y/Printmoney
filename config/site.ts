// Centralized brand configuration — use these constants throughout the
// app instead of hardcoding brand strings. A rename later means editing
// this file, not grepping the whole codebase.

export const SITE_NAME = 'Naboroo'
export const SITE_SHORT_NAME = 'Naboroo'

// Live domain. The brand's permanent home is naboroo.com, but that domain
// isn't connected/verified in Vercel yet — this intentionally still points
// at the current live site until the migration (DNS, OAuth redirect URIs,
// Stripe webhook, etc. — see the rebrand report) is approved and executed.
// Everything that needs the site's domain reads this one constant, so the
// cutover is a one-line edit here, not a codebase-wide find/replace.
export const SITE_DOMAIN = 'backyourtake.com'
export const SITE_URL = `https://${SITE_DOMAIN}`

// The brand's intended permanent domain — not live yet. Referenced only by
// documentation/instructions, never by app logic, until the real migration
// happens (see the rebrand report's domain-migration section).
export const NABOROO_TARGET_DOMAIN = 'naboroo.com'

// Contact email. Points at the current working domain — naboroo.com's
// mailboxes (support@/hello@naboroo.com) don't exist yet; switch this once
// that domain's email provider and DNS (MX/SPF/DKIM) are set up.
export const SITE_CONTACT_EMAIL = 'hello@backyourtake.com'

// Official brand taglines (brand identity, section 1) — used sparingly
// (nav strap line, footer, auth pages, email footer), not as homepage copy.
export const BRAND_TAGLINE_PRIMARY = 'Good help is closer than you think.'
export const BRAND_TAGLINE_SECONDARY = 'Your neighborhood marketplace.'

// Homepage hero copy — industry-specific (cleaning), distinct from the
// industry-neutral brand taglines above.
export const SITE_TAGLINE = 'A cleaner home'
export const SITE_TAGLINE_ACCENT = 'starts here.'
export const SITE_SUBTAGLINE = 'Discover local cleaning professionals or post a cleaning request for free.'
export const SITE_DESCRIPTION =
  'Find local cleaning professionals, explore businesses near you or post a cleaning request for free. Discover your neighborhood with Naboroo.'

// A free local-services marketplace that connects consumers directly with
// local businesses. Never implies Naboroo books jobs, guarantees a quote,
// or acts as the service provider itself.
export const SITE_POSITIONING =
  'A free local-services marketplace — consumers post what they need, local businesses reach out directly, with no fees for consumers and no sales calls for businesses.'

// The one industry live at launch. Keeping this as a single config point
// (rather than scattering "cleaning" through copy) is what makes adding a
// second industry later a content change, not a rewrite. The brand itself
// (name, logo, domain) is intentionally industry-neutral so Naboroo can
// expand beyond cleaning later without another rebrand.
export const LAUNCH_INDUSTRY_KEY = 'cleaning'
export const LAUNCH_INDUSTRY_NAME = 'Cleaning'

// Launch market — shown in copy as "currently serving"; the `markets`
// table is the actual source of truth for what's active.
export const LAUNCH_MARKET_NAME = 'Broward County & South Florida'

// Brand color tokens — mirrors tailwind.config.ts `accent`/`accentDark`/
// `accentSoft`. Kept here too for the few places (emails, OG image, charts)
// that render outside Tailwind's class system and need raw hex values.
export const BRAND_COLORS = {
  primary: '#167A52',
  primaryHover: '#126644',
  dark: '#153B30',
  light: '#E8F5ED',
  pageBg: '#FAFAF7',
  cardBg: '#FFFFFF',
  textPrimary: '#172B24',
  textSecondary: '#64748B',
  border: '#E2E8E5',
}

// Social accounts — add a URL here only once that account actually exists.
// An empty string renders nothing wherever these are used (same pattern as
// META_PIXEL_ID below), so this never links out to an account that doesn't
// exist yet.
export const SOCIAL_LINKS = {
  twitter: '',
  instagram: '',
  tiktok: '',
}

// Meta/Facebook Pixel — ad-conversion tracking. Blank disables it entirely
// (components/MetaPixel.tsx renders nothing without an ID), so this is safe
// to leave unset in any environment that doesn't need it.
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || ''
