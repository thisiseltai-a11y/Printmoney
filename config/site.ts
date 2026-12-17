// Site-wide settings that aren't secrets — safe to read from NEXT_PUBLIC_*
// env vars.

// Meta/Facebook Pixel — ad-conversion tracking. Blank disables it entirely
// (components/MetaPixel.tsx renders nothing without an ID), so this is safe
// to leave unset in any environment that doesn't need it.
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || ''
