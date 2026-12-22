import type { Metadata } from 'next'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Admin overview: ${SITE_NAME}` }

export default function AdminOverviewPage() {
  return (
    <div className="space-y-4">
      <div className="rounded-card border border-line bg-panel p-6">
        <p className="text-sm text-muted">
          The full marketplace overview (requests, businesses, categories &amp; markets, pricing, and the
          acquisition funnel) lands with the business + admin dashboards phase of the LocalHub build.
          <a href="/admin/analytics" className="ml-1 text-accent underline">
            Visitor analytics
          </a>{' '}
          and the{' '}
          <a href="/admin/audit" className="text-accent underline">
            audit log
          </a>{' '}
          are available now.
        </p>
      </div>
    </div>
  )
}
