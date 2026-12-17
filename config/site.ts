// Site-wide settings that aren't secrets — safe to read from NEXT_PUBLIC_*
// env vars. Centralized here (name/taglines, not just the pixel id) because
// "SharpEdge" is a temporary brand name per the product owner — a future
// rename should mean editing this file, not grepping the whole codebase.

export const SITE_NAME = 'SharpEdge'
export const SITE_TAGLINE = 'Think you know ball?'
export const SITE_TAGLINE_ACCENT = 'Prove it.'
export const SITE_SUBTAGLINE = 'Predict. Discuss. Compete.'

// Meta/Facebook Pixel — ad-conversion tracking. Blank disables it entirely
// (components/MetaPixel.tsx renders nothing without an ID), so this is safe
// to leave unset in any environment that doesn't need it.
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || ''
