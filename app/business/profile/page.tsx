import type { Metadata } from 'next'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { getCurrentUser } from '@/lib/supabase/server'
import { getBusinessProfileByUserId, getPortfolioPhotos } from '@/lib/businesses'
import { getCategoriesForIndustry } from '@/lib/categories'
import { SITE_NAME } from '@/config/site'
import PhotoUploadField from '@/components/business/PhotoUploadField'
import ShareProfileButton from '@/components/business/ShareProfileButton'
import { updateBusiness, uploadLogo, uploadCover, uploadPortfolioPhoto, deletePortfolioPhoto } from './actions'

export const metadata: Metadata = { title: `Edit business profile: ${SITE_NAME}` }
export const dynamic = 'force-dynamic'

export default async function BusinessProfileEditPage({
  searchParams,
}: {
  searchParams: { error?: string }
}) {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/business/profile')

  const business = await getBusinessProfileByUserId(user.id)
  if (!business) redirect('/business/onboarding')

  const [categories, portfolioPhotos] = await Promise.all([
    getCategoriesForIndustry('cleaning'),
    getPortfolioPhotos(business.id),
  ])

  return (
    <div className="mx-auto max-w-lg px-6 py-12">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-grotesk text-2xl font-semibold text-ink">Edit your business profile</h1>
        <ShareProfileButton businessId={business.id} />
      </div>

      {searchParams.error && (
        <p className="mt-4 rounded-sm border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-critical">
          {searchParams.error}
        </p>
      )}

      <div className="mt-6 space-y-3">
        <PhotoUploadField action={uploadCover} currentUrl={business.coverUrl} label="Cover image" shape="wide" />
        <PhotoUploadField action={uploadLogo} currentUrl={business.logoUrl} label="Logo" />
      </div>

      <div className="mt-6">
        <p className="mb-2 text-xs font-medium text-muted">Portfolio photos (up to 12)</p>
        <div className="grid grid-cols-4 gap-2">
          {portfolioPhotos.map((photo) => (
            <form key={photo.id} action={deletePortfolioPhoto} className="group relative aspect-square overflow-hidden rounded-card border border-line">
              <Image src={photo.url} alt="Portfolio" fill unoptimized className="object-cover" />
              <input type="hidden" name="photoId" value={photo.id} />
              <button
                type="submit"
                aria-label="Remove photo"
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition group-hover:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </form>
          ))}
          {portfolioPhotos.length < 12 && (
            <PhotoUploadField action={uploadPortfolioPhoto} currentUrl={null} label="" shape="grid" />
          )}
        </div>
      </div>

      <form action={updateBusiness} className="mt-8 space-y-5">
        <div>
          <label htmlFor="businessName" className="mb-1 block text-xs font-medium text-muted">
            Business name
          </label>
          <input id="businessName" name="businessName" type="text" required maxLength={120} defaultValue={business.businessName} className="field-input" />
        </div>

        <div>
          <label htmlFor="description" className="mb-1 block text-xs font-medium text-muted">
            About your business
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            maxLength={600}
            defaultValue={business.description ?? ''}
            className="field-input h-auto resize-none py-3"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="zip" className="mb-1 block text-xs font-medium text-muted">
              Service area ZIP
            </label>
            <input id="zip" name="zip" type="text" inputMode="numeric" maxLength={5} required defaultValue={business.zip ?? ''} className="field-input" />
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
              defaultValue={business.serviceRadiusMiles}
              className="field-input"
            />
          </div>
        </div>

        <div>
          <p className="mb-1 block text-xs font-medium text-muted">Services you offer</p>
          <div className="grid grid-cols-2 gap-2">
            {categories.map((c) => (
              <label key={c.id} className="flex items-center gap-2 rounded-sm border border-line bg-white px-3 py-2 text-sm text-ink">
                <input
                  type="checkbox"
                  name="categoryIds"
                  value={c.id}
                  defaultChecked={business.categoryIds.includes(c.id)}
                  className="h-4 w-4 accent-accent"
                />
                {c.name}
              </label>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="website" className="mb-1 block text-xs font-medium text-muted">
            Website
          </label>
          <input id="website" name="website" type="url" defaultValue={business.website ?? ''} placeholder="https://" className="field-input" />
        </div>

        <button type="submit" className="w-full rounded-sm bg-accent py-3 font-semibold text-white transition hover:opacity-90">
          Save changes
        </button>
      </form>
    </div>
  )
}
