import Link from 'next/link'
import type { Metadata } from 'next'
import {
  Sparkles,
  Home as HomeIcon,
  Repeat,
  DoorOpen,
  Building2,
  Palmtree,
  HardHat,
  Briefcase,
  MoreHorizontal,
  MapPin,
  ClipboardList,
  MessageSquare,
  CheckCircle2,
  Search,
  PlusCircle,
} from 'lucide-react'
import { getCategoriesForIndustry } from '@/lib/categories'
import { getRecentActiveRequests } from '@/lib/cleaningRequests'
import { listAllBusinesses } from '@/lib/businesses'
import { dbConfigured } from '@/lib/supabase'
import {
  SITE_NAME,
  SITE_TAGLINE,
  SITE_TAGLINE_ACCENT,
  SITE_SUBTAGLINE,
  LAUNCH_MARKET_NAME,
  BRAND_TAGLINE_PRIMARY,
} from '@/config/site'

export const metadata: Metadata = {
  title: `${SITE_NAME} — Find trusted cleaning help near you`,
  description: `Post what you need done free, or browse local cleaning businesses near you. ${SITE_NAME} connects homeowners with independent cleaning pros.`,
  alternates: { canonical: '/' },
}

const CATEGORY_ICONS: Record<string, typeof Sparkles> = {
  standard: HomeIcon,
  deep: Sparkles,
  recurring: Repeat,
  move_in: DoorOpen,
  move_out: DoorOpen,
  apartment: Building2,
  airbnb: Palmtree,
  post_construction: HardHat,
  office: Briefcase,
  other: MoreHorizontal,
}

function timeAgo(iso: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 3600) return `${Math.max(1, Math.floor(seconds / 60))}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  return `${Math.floor(seconds / 86400)}d ago`
}

const FREQUENCY_LABELS: Record<string, string> = {
  one_time: 'One-time',
  weekly: 'Weekly',
  biweekly: 'Biweekly',
  monthly: 'Monthly',
  not_sure: 'Flexible',
}

export default async function HomePage() {
  const configured = dbConfigured()
  const [categories, recentRequests, businesses] = configured
    ? await Promise.all([getCategoriesForIndustry('cleaning'), getRecentActiveRequests(6), listAllBusinesses(6)])
    : [[], [], []]

  return (
    <div>
      {/* ── Hero ──────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-line">
        <div className="ambient-glow-accent" />
        <div className="relative mx-auto max-w-5xl px-6 py-16 text-center sm:py-24">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-muted">
            <MapPin className="h-3.5 w-3.5 text-accent" />
            Now serving {LAUNCH_MARKET_NAME}
          </p>
          <h1 className="mt-5 font-grotesk text-4xl font-semibold text-ink sm:text-5xl">
            {SITE_TAGLINE} <span className="text-accent">{SITE_TAGLINE_ACCENT}</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-muted sm:text-lg">{SITE_SUBTAGLINE}</p>

          <div className="mx-auto mt-8 grid max-w-2xl gap-3 sm:grid-cols-3">
            <Link
              href="/cleaners"
              className="flex h-12 items-center justify-center gap-2 rounded-sm border border-line bg-white px-5 text-sm font-semibold text-ink transition hover:border-accent/50"
            >
              <Search className="h-4 w-4" />
              Find cleaners
            </Link>
            <Link
              href="/post-request"
              className="flex h-12 items-center justify-center gap-2 rounded-sm bg-accent px-5 text-sm font-semibold text-white transition hover:opacity-90"
            >
              <PlusCircle className="h-4 w-4" />
              Post a request
            </Link>
            <Link
              href="/for-businesses"
              className="flex h-12 items-center justify-center gap-2 rounded-sm bg-ink px-5 text-sm font-semibold text-white transition hover:opacity-90"
            >
              <Briefcase className="h-4 w-4" />
              Find customers
            </Link>
          </div>
          <p className="mt-4 text-xs text-muted/80">
            Free for customers. No bidding wars, no spam calls — businesses reach out to you directly.
          </p>
        </div>
      </section>

      {/* ── Category grid ─────────────────────────────────────── */}
      <section className="mx-auto max-w-5xl px-6 py-12">
        <h2 className="font-grotesk text-xl font-semibold text-ink">What kind of cleaning do you need?</h2>
        {categories.length === 0 ? (
          <p className="mt-4 text-sm text-muted">Categories will appear here once the marketplace database is connected.</p>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {categories.map((c) => {
              const Icon = CATEGORY_ICONS[c.key] ?? Sparkles
              return (
                <Link
                  key={c.id}
                  href={`/cleaners?category=${c.key}`}
                  className="card-lift flex flex-col items-center gap-2 rounded-card border border-line bg-white p-4 text-center"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accentSoft text-accent">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-medium text-ink">{c.name}</span>
                </Link>
              )
            })}
          </div>
        )}
      </section>

      {/* ── Recent requests ───────────────────────────────────── */}
      <section className="border-t border-line bg-panel/60">
        <div className="mx-auto max-w-5xl px-6 py-12">
          <div className="flex items-center justify-between">
            <h2 className="font-grotesk text-xl font-semibold text-ink">Recent requests</h2>
            <Link href="/opportunities" className="text-sm font-medium text-accent hover:underline">
              Browse all
            </Link>
          </div>

          {recentRequests.length === 0 ? (
            <div className="mt-5 rounded-card border border-dashed border-line bg-white p-8 text-center">
              <p className="text-sm text-muted">
                No requests posted yet. Be the first customer in {LAUNCH_MARKET_NAME} to post one.
              </p>
              <Link
                href="/post-request"
                className="mt-3 inline-block rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
              >
                Post a request
              </Link>
            </div>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {recentRequests.map((r) => (
                <div key={r.id} className="rounded-card border border-line bg-white p-4">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>{r.zip}</span>
                    <span>{timeAgo(r.publishedAt)}</span>
                  </div>
                  <p className="mt-2 text-sm font-medium text-ink">
                    {FREQUENCY_LABELS[r.frequency] ?? r.frequency} cleaning
                    {r.bedrooms ? ` · ${r.bedrooms} bd` : ''}
                    {r.bathrooms ? ` / ${r.bathrooms} ba` : ''}
                  </p>
                  {r.details && <p className="mt-1 line-clamp-2 text-xs text-muted">{r.details}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── Featured businesses ───────────────────────────────── */}
      <section className="mx-auto max-w-5xl px-6 py-12">
        <div className="flex items-center justify-between">
          <h2 className="font-grotesk text-xl font-semibold text-ink">Cleaning businesses near you</h2>
          <Link href="/cleaners" className="text-sm font-medium text-accent hover:underline">
            View directory
          </Link>
        </div>

        {businesses.length === 0 ? (
          <div className="mt-5 rounded-card border border-dashed border-line bg-white p-8 text-center">
            <p className="text-sm text-muted">
              Cleaning businesses in {LAUNCH_MARKET_NAME} are joining now — check back soon, or be one of the first.
            </p>
            <Link
              href="/for-businesses"
              className="mt-3 inline-block rounded-sm border border-line px-4 py-2 text-sm font-semibold text-ink hover:border-accent/50"
            >
              List your business free
            </Link>
          </div>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {businesses.map((b) => (
              <Link
                key={b.id}
                href={`/businesses/${b.id}`}
                className="card-lift rounded-card border border-line bg-white p-4"
              >
                <p className="text-sm font-semibold text-ink">{b.businessName}</p>
                {b.zip && <p className="mt-0.5 text-xs text-muted">Serves {b.zip} and nearby</p>}
                {b.description && <p className="mt-2 line-clamp-2 text-xs text-muted">{b.description}</p>}
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* ── How it works ──────────────────────────────────────── */}
      <section className="border-t border-line bg-panel/60">
        <div className="mx-auto max-w-5xl px-6 py-12">
          <h2 className="font-grotesk text-xl font-semibold text-ink">How it works</h2>
          <p className="mt-1 text-sm text-muted">{BRAND_TAGLINE_PRIMARY}</p>
          <div className="mt-6 grid gap-6 sm:grid-cols-3">
            {[
              { icon: ClipboardList, title: 'Post your request', body: 'Tell us what you need in under a minute — no account required to start.' },
              { icon: MessageSquare, title: 'Businesses reach out', body: 'Local cleaning businesses that cover your area message you directly.' },
              { icon: CheckCircle2, title: 'Choose who to work with', body: 'Compare, chat, and decide — there\u2019s never a fee or a required booking.' },
            ].map(({ icon: Icon, title, body }) => (
              <div key={title}>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accentSoft text-accent">
                  <Icon className="h-5 w-5" />
                </div>
                <p className="mt-3 font-grotesk text-base font-semibold text-ink">{title}</p>
                <p className="mt-1 text-sm text-muted">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Business CTA ──────────────────────────────────────── */}
      <section className="mx-auto max-w-5xl px-6 py-14">
        <div className="rounded-card border border-line bg-ink px-6 py-10 text-center sm:px-12">
          <h2 className="font-grotesk text-2xl font-semibold text-white">Your next customer could be right around the corner.</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-white/70">
            Join Naboroo for free, discover local cleaning opportunities, and connect with potential customers —
            five conversations a month, no commission.
          </p>
          <Link
            href="/for-businesses"
            className="mt-5 inline-block rounded-sm bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
          >
            Join as a business
          </Link>
        </div>
      </section>
    </div>
  )
}
