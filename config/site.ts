// Centralized brand configuration — use these constants throughout the
// app instead of hardcoding brand strings, so a future rename (like this
// one, SharpEdge → BackYourTake) means editing this file, not grepping the
// whole codebase.

export const SITE_NAME = 'BackYourTake'
export const SITE_SHORT_NAME = 'BYT'
export const SITE_DOMAIN = 'backyourtake.com'
export const SITE_URL = `https://${SITE_DOMAIN}`
export const SITE_CONTACT_EMAIL = 'hello@backyourtake.com'

export const SITE_TAGLINE = 'Think you know ball?'
export const SITE_TAGLINE_ACCENT = 'Prove it.'
export const SITE_SUBTAGLINE = 'Predict. Discuss. Compete.'
export const SITE_DESCRIPTION =
  'Make your predictions, challenge your friends, join the conversation, and prove how well you know football.'

// A free social sports entertainment platform — predictions, discussion,
// competition and fan reputation. Never implies real-money wagering or
// guaranteed returns in any copy that uses these.
export const SITE_POSITIONING =
  'A free social sports entertainment platform powered by predictions, discussions, competition, and fan reputation.'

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
