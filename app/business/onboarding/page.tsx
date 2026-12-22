import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/server'
import { getBusinessProfileByUserId } from '@/lib/businesses'
import { getCategoriesForIndustry } from '@/lib/categories'
import { SITE_NAME } from '@/config/site'
import { registerBusiness } from './actions'

export const metadata: Metadata = { title: `List your business: ${SITE_NAME}` }
export const dynamic = 'force-dynamic'

// Self-serve business signup — no sales call, no approval queue. Anyone
// signed in can create one business profile; "one login, both roles" per
// the brief means this never checks or sets anything on user_profiles.
export default async function BusinessOnboardingPage({
  searchParams,
}: {
  searchParams: { error?: string }
}) {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/business/onboarding')

  const existing = await getBusinessProfileByUserId(user.id)
  if (existing) redirect('/business/dashboard')

  const categories = await getCategoriesForIndustry('cleaning')

  return (
    <div className="mx-auto max-w-lg px-6 py-12">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">List your cleaning business</h1>
      <p className="mt-1 text-sm text-muted">
        Free to join. Browse real customer requests and message up to 5 new customers a month at no cost — upgrade
        only if you want more.
      </p>

      {searchParams.error && (
        <p className="mt-4 rounded-sm border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-critical">
          {searchParams.error}
        </p>
      )}

      <form action={registerBusiness} className="mt-6 space-y-5">
        <div>
          <label htmlFor="businessName" className="mb-1 block text-xs font-medium text-muted">
            Business name
          </label>
          <input id="businessName" name="businessName" type="text" required maxLength={120} className="field-input" />
        </div>

        <div>
          <label htmlFor="description" className="mb-1 block text-xs font-medium text-muted">
            About your business (optional)
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            maxLength={600}
            placeholder="What makes your cleaning business stand out?"
            className="field-input h-auto resize-none py-3"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="zip" className="mb-1 block text-xs font-medium text-muted">
              Service area ZIP
            </label>
            <input
              id="zip"
              name="zip"
              type="text"
              inputMode="numeric"
              maxLength={5}
              required
              placeholder="33301"
              className="field-input"
            />
          </div>
          <div>
            <label htmlFor="serviceRadiusMiles" className="mb-1 block text-xs font-medium text-muted">
              Service radius (miles)
            </label>
            <input
              id="serviceRadiusMiles"
              name="serviceRadiusMiles"
              type="number"
              min={1}
              max={200}
              defaultValue={15}
              className="field-input"
            />
          </div>
        </div>

        <div>
          <p className="mb-1 block text-xs font-medium text-muted">Services you offer</p>
          {categories.length === 0 ? (
            <p className="text-sm text-muted">Categories will appear here once the marketplace database is connected.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {categories.map((c) => (
                <label
                  key={c.id}
                  className="flex items-center gap-2 rounded-sm border border-line bg-white px-3 py-2 text-sm text-ink"
                >
                  <input type="checkbox" name="categoryIds" value={c.id} className="h-4 w-4 accent-accent" />
                  {c.name}
                </label>
              ))}
            </div>
          )}
        </div>

        <div>
          <label htmlFor="website" className="mb-1 block text-xs font-medium text-muted">
            Website (optional)
          </label>
          <input id="website" name="website" type="url" placeholder="https://" className="field-input" />
        </div>

        <button type="submit" className="w-full rounded-sm bg-accent py-3 font-semibold text-white transition hover:opacity-90">
          List my business
        </button>
      </form>
    </div>
  )
}
