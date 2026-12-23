import type { MetadataRoute } from 'next'
import { SITE_NAME, SITE_SHORT_NAME, SITE_DESCRIPTION, BRAND_COLORS } from '@/config/site'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_SHORT_NAME,
    description: SITE_DESCRIPTION,
    start_url: '/',
    display: 'standalone',
    background_color: BRAND_COLORS.pageBg,
    theme_color: BRAND_COLORS.primary,
    icons: [
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
