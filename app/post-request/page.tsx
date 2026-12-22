import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getCurrentUser } from '@/lib/supabase/server'
import { getCategoriesForIndustry } from '@/lib/categories'
import { SITE_NAME } from '@/config/site'
import PostRequestForm from '@/components/post-request/PostRequestForm'

export const metadata: Metadata = {
  title: `Post a cleaning request: ${SITE_NAME}`,
  description: `Tell us what you need cleaned, free, in under a minute. No account required to start.`,
  alternates: { canonical: '/post-request' },
}
export const dynamic = 'force-dynamic'

export default async function PostRequestPage({
  searchParams,
}: {
  searchParams: { error?: string }
}) {
  const [user, categories] = await Promise.all([getCurrentUser(), getCategoriesForIndustry('cleaning')])

  return (
    <div className="mx-auto max-w-lg px-6 py-12">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Post your cleaning request</h1>
      <p className="mt-1 text-sm text-muted">
        Post your cleaning request for free. Local cleaning professionals can discover your request and contact you.
      </p>

      {searchParams.error && (
        <p className="mt-4 rounded-sm border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-critical">
          {searchParams.error}
        </p>
      )}

      <div className="mt-6">
        <Suspense fallback={null}>
          <PostRequestForm categories={categories} isAuthed={!!user} />
        </Suspense>
      </div>
    </div>
  )
}
