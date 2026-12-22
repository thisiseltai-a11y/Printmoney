import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/config/site'

// Only evergreen public routes — city/ZIP-specific pages are intentionally
// skipped to avoid thin, near-duplicate pages before there's real
// per-market content to put on them.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_BASE_URL || SITE_URL
  const routes = ['', '/cleaners', '/for-businesses', '/pricing', '/post-request', '/contact', '/terms', '/privacy', '/community-guidelines']
  return routes.map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date(),
    changeFrequency: path === '' ? 'daily' : 'weekly',
    priority: path === '' ? 1 : 0.6,
  }))
}
