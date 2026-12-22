import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { CheckCircle2 } from 'lucide-react'
import { getRequestById } from '@/lib/cleaningRequests'
import { getCurrentUser } from '@/lib/supabase/server'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Request posted: ${SITE_NAME}` }
export const dynamic = 'force-dynamic'

export default async function PostRequestSuccessPage({
  searchParams,
}: {
  searchParams: { id?: string }
}) {
  const id = Number(searchParams.id)
  const user = await getCurrentUser()
  if (!user || !Number.isFinite(id)) redirect('/post-request')

  const request = await getRequestById(id)
  if (!request || request.consumerId !== user.id) redirect('/post-request')

  return (
    <div className="mx-auto max-w-md px-6 py-16 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accentSoft text-accent">
        <CheckCircle2 className="h-7 w-7" />
      </div>
      <h1 className="mt-4 font-grotesk text-2xl font-semibold text-ink">Your request is live</h1>
      <p className="mt-2 text-sm text-muted">
        Cleaning businesses serving {request.zip} can now see your request and reach out to you directly. We&apos;ll
        let you know when someone does.
      </p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Link href="/my-requests" className="rounded-sm bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
          View my requests
        </Link>
        <Link href="/" className="rounded-sm border border-line px-5 py-2.5 text-sm font-semibold text-ink hover:border-accent/50">
          Back to home
        </Link>
      </div>
    </div>
  )
}
