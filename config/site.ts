// Centralized brand configuration — use these constants throughout the
// app instead of hardcoding brand strings. "LocalHub" is an explicitly
// temporary placeholder name (per the pivot brief) — renaming later means
// editing this file, not grepping the whole codebase.

export const SITE_NAME = 'LocalHub'
export const SITE_SHORT_NAME = 'LocalHub'
// Live domain — the product name (LocalHub) hasn't moved to its own
// domain yet, so this intentionally still points at the current live site.
export const SITE_DOMAIN = 'backyourtake.com'
export const SITE_URL = `https://${SITE_DOMAIN}`
export const SITE_CONTACT_EMAIL = 'hello@backyourtake.com'

export const SITE_TAGLINE = 'A cleaner home'
export const SITE_TAGLINE_ACCENT = 'starts here.'
export const SITE_SUBTAGLINE = 'Discover local cleaning professionals or post a cleaning request for free.'
export const SITE_DESCRIPTION =
  'Post your cleaning request free, and hear directly from local cleaning businesses — no bidding wars, no spam calls, no middleman booking your job for you.'

// A free local-services marketplace that connects consumers directly with
// local businesses. Never implies LocalHub books jobs, guarantees a quote,
// or acts as the service provider itself.
export const SITE_POSITIONING =
  'A free local-services marketplace — consumers post what they need, local businesses reach out directly, with no fees for consumers and no sales calls for businesses.'

// The one industry live at launch. Keeping this as a single config point
// (rather than scattering "cleaning" through copy) is what makes adding a
// second industry later a content change, not a rewrite.
export const LAUNCH_INDUSTRY_KEY = 'cleaning'
export const LAUNCH_INDUSTRY_NAME = 'Cleaning'

// Launch market — shown in copy as "currently serving"; the `markets`
// table is the actual source of truth for what's active.
export const LAUNCH_MARKET_NAME = 'Broward County & South Florida'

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
