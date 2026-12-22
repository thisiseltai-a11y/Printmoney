import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Bell, MessageSquare, Pencil, Share2, Sparkles, Target } from 'lucide-react'
import { getCurrentUser } from '@/lib/supabase/server'
import { getBusinessProfileByUserId } from '@/lib/businesses'
import { getEffectivePlan, getConversationUsageThisMonth } from '@/lib/subscriptions'
import { listActiveRequests } from '@/lib/cleaningRequests'
import { getConversationsForUser } from '@/lib/messaging'
import { getTrialStatus } from '@/lib/notificationMatching'
import { getNotificationPreferences } from '@/lib/notifications'
import { getUsernamesByIds } from '@/lib/userProfiles'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Business dashboard: ${SITE_NAME}` }
export const dynamic = 'force-dynamic'

export default async function BusinessDashboardPage({
  searchParams,
}: {
  searchParams: { welcome?: string }
}) {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/business/dashboard')

  const business = await getBusinessProfileByUserId(user.id)
  if (!business) redirect('/business/onboarding')

  const [effectivePlan, used, matchingRequests, conversations, trial, notificationPrefs] = await Promise.all([
    getEffectivePlan(business.id),
    getConversationUsageThisMonth(business.id),
    listActiveRequests({ zip: business.zip ?? undefined, maxDistanceMiles: business.serviceRadiusMiles, limit: 200 }),
    getConversationsForUser(user.id, business.id),
    getTrialStatus(business.id),
    getNotificationPreferences(user.id),
  ])

  const setupSteps = [
    { done: !!business.description, label: 'Add a business description', href: '/business/profile' },
    { done: !!business.logoUrl, label: 'Add a business logo', href: '/business/profile' },
    { done: business.categoryIds.length > 0, label: 'Select the services you offer', href: '/business/profile' },
    { done: !!business.zip, label: 'Set your service area', href: '/business/profile' },
    {
      done: notificationPrefs.emailEnabled && !notificationPrefs.unsubscribedAt,
      label: 'Enable opportunity notifications',
      href: '/account',
    },
  ]
  const incompleteSteps = setupSteps.filter((s) => !s.done)

  const matchedCount = matchingRequests.filter((r) => business.categoryIds.includes(r.categoryId)).length
  const recentConversations = conversations.slice(0, 5)
  const consumerIds = recentConversations.map((c) => c.consumerId)
  const usernames = await getUsernamesByIds(consumerIds)

  const allowance = effectivePlan.plan.monthlyConversationAllowance
  const usagePct = allowance > 0 ? Math.min(100, Math.round((used / allowance) * 100)) : 0

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      {searchParams.welcome === '1' && (
        <div className="mb-6 rounded-card border border-accent/30 bg-accentSoft p-4 text-sm text-ink">
          Your business is listed! You&apos;ll start seeing matching requests in{' '}
          <Link href="/opportunities" className="font-semibold text-accent hover:underline">
            Opportunities
          </Link>
          .
        </div>
      )}

      <div className="flex items-center justify-between">
        <h1 className="font-grotesk text-2xl font-semibold text-ink">{business.businessName}</h1>
        <Link href="/business/profile" className="flex items-center gap-1.5 text-sm font-medium text-accent hover:underline">
          <Pencil className="h-3.5 w-3.5" />
          Edit profile
        </Link>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-card border border-line bg-white p-5">
          <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted/70">
            <Target className="h-3.5 w-3.5" />
            Open opportunities
          </p>
          <p className="mt-2 text-2xl font-semibold text-ink">{matchedCount}</p>
          <Link href="/opportunities" className="mt-2 inline-block text-sm font-medium text-accent hover:underline">
            View opportunities
          </Link>
        </div>

        <div className="rounded-card border border-line bg-white p-5">
          <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted/70">
            <Sparkles className="h-3.5 w-3.5" />
            {effectivePlan.plan.name} plan
          </p>
          <p className="mt-2 text-2xl font-semibold text-ink">
            {used} / {allowance}
            <span className="ml-1 text-sm font-normal text-muted">conversations used this month</span>
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-panel">
            <div className="h-full bg-accent" style={{ width: `${usagePct}%` }} />
          </div>
          {effectivePlan.isComplimentary && effectivePlan.complimentaryUntil && (
            <p className="mt-2 text-xs text-muted">
              Complimentary access until {new Date(effectivePlan.complimentaryUntil).toLocaleDateString()} — no card
              on file, nothing charges automatically after that date.
            </p>
          )}
          <Link href="/pricing" className="mt-2 inline-block text-sm font-medium text-accent hover:underline">
            {effectivePlan.isComplimentary ? 'View plans' : 'Upgrade'}
          </Link>
        </div>
      </div>

      {incompleteSteps.length > 0 && (
        <div className="mt-4 rounded-card border border-line bg-white p-5">
          <p className="text-sm font-semibold text-ink">Finish setting up your profile</p>
          <p className="mt-0.5 text-xs text-muted">A complete profile gets more replies and more opportunity matches.</p>
          <div className="mt-3 space-y-2">
            {incompleteSteps.map((s) => (
              <Link key={s.label} href={s.href} className="flex items-center justify-between rounded-sm border border-line px-3 py-2 text-sm hover:border-accent/50">
                <span className="text-ink">{s.label}</span>
                <span className="text-xs font-medium text-accent">Do this</span>
              </Link>
            ))}
            <Link href={`/businesses/${business.id}`} className="flex items-center justify-between rounded-sm border border-line px-3 py-2 text-sm hover:border-accent/50">
              <span className="flex items-center gap-1.5 text-ink">
                <Share2 className="h-3.5 w-3.5" />
                Share your profile
              </span>
              <span className="text-xs font-medium text-accent">View</span>
            </Link>
          </div>
        </div>
      )}

      <div className="mt-4 rounded-card border border-line bg-white p-5">
        <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted/70">
          <Bell className="h-3.5 w-3.5" />
          Instant notifications
        </p>
        {trial.trialStartedAt ? (
          <p className="mt-2 text-sm text-ink">
            {trial.active
              ? `Your free instant-notification trial ends in ${trial.daysRemaining} day${trial.daysRemaining === 1 ? '' : 's'}.`
              : 'Your instant-notification trial has ended — new matches now arrive in your daily email digest. You can switch back to instant in Account settings.'}
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted">
            You&apos;ll get a free 7-day trial of instant email alerts starting the moment your first matching request comes in.
          </p>
        )}
      </div>

      <div className="mt-6">
        <div className="flex items-center justify-between">
          <h2 className="font-grotesk text-lg font-semibold text-ink">Recent conversations</h2>
          <Link href="/messages" className="text-sm font-medium text-accent hover:underline">
            View all
          </Link>
        </div>
        {recentConversations.length === 0 ? (
          <div className="mt-3 rounded-card border border-dashed border-line bg-white p-6 text-center">
            <MessageSquare className="mx-auto h-6 w-6 text-muted" />
            <p className="mt-2 text-sm text-muted">No conversations yet — browse opportunities to get started.</p>
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            {recentConversations.map((c) => (
              <Link key={c.id} href={`/messages/${c.id}`} className="flex items-center justify-between rounded-card border border-line bg-white p-3 text-sm hover:border-accent/50">
                <span className="font-medium text-ink">{usernames.get(c.consumerId) ?? 'Customer'}</span>
                <span className="truncate text-muted">{c.lastMessageBody ?? 'Say hello'}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
