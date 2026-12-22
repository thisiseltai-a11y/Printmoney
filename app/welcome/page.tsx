import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { PlusCircle, Briefcase } from 'lucide-react'
import { getCurrentUser } from '@/lib/supabase/server'
import { getBusinessProfileByUserId } from '@/lib/businesses'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Welcome: ${SITE_NAME}` }
export const dynamic = 'force-dynamic'

// Shown once right after signup (see app/(auth)/actions.ts) — one login
// can hold both a consumer and a business profile, so this never asks the
// person to permanently "choose a role," just where they want to start.
export default async function WelcomePage() {
  const user = await getCurrentUser()
  if (!user) redirect('/signup')

  const business = await getBusinessProfileByUserId(user.id)
  if (business) redirect('/business/dashboard')

  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-center font-grotesk text-2xl font-semibold text-ink">What brings you to {SITE_NAME}?</h1>
      <p className="mt-2 text-center text-sm text-muted">You can always do both from the same account later.</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link
          href="/post-request"
          className="card-lift flex flex-col items-start gap-3 rounded-card border border-line bg-white p-6"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accentSoft text-accent">
            <PlusCircle className="h-5 w-5" />
          </div>
          <p className="font-grotesk text-base font-semibold text-ink">I need cleaning done</p>
          <p className="text-sm text-muted">Post what you need and hear from local businesses — free, no obligation.</p>
        </Link>

        <Link
          href="/business/onboarding"
          className="card-lift flex flex-col items-start gap-3 rounded-card border border-line bg-white p-6"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accentSoft text-accent">
            <Briefcase className="h-5 w-5" />
          </div>
          <p className="font-grotesk text-base font-semibold text-ink">I run a cleaning business</p>
          <p className="text-sm text-muted">List your business free and browse real customer requests near you.</p>
        </Link>
      </div>

      <p className="mt-8 text-center text-sm text-muted">
        <Link href="/" className="text-accent hover:underline">
          Just browsing for now
        </Link>
      </p>
    </div>
  )
}
