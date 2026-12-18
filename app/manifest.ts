import type { MetadataRoute } from 'next'
import { SITE_NAME, SITE_SHORT_NAME, SITE_DESCRIPTION } from '@/config/site'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_SHORT_NAME,
    description: SITE_DESCRIPTION,
    start_url: '/',
    display: 'standalone',
    background_color: '#0B0F17',
    theme_color: '#0B0F17',
    icons: [{ src: '/icon', sizes: '32x32', type: 'image/png' }],
  }
}
