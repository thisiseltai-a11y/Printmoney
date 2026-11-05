import Link from 'next/link'
import Image from 'next/image'
import { Car } from 'lucide-react'
import type { Listing } from '@/lib/db'
import { centsToDisplay } from '@/lib/money'

export default function ListingCard({ listing, href }: { listing: Listing; href?: string }) {
  const title = [listing.year, listing.make, listing.model].filter(Boolean).join(' ')
  const photo = listing.photos?.[0]

  return (
    <Link
      href={href ?? `/listings/${listing.id}`}
      className="card-lift group overflow-hidden rounded-card border border-line bg-panel transition-colors hover:border-amber/40"
    >
      <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-raised">
        {photo ? (
          <Image
            src={photo}
            alt={title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition group-hover:scale-[1.02]"
          />
        ) : (
          <Car className="h-10 w-10 text-muted" />
        )}
        {listing.status === 'pending_sale' && (
          <span className="absolute left-2 top-2 rounded-full bg-amber/90 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-white">
            Pending sale
          </span>
        )}
      </div>
      <div className="p-4">
        <h3 className="font-grotesk text-base font-semibold text-ink">{title || 'Vehicle'}</h3>
        {listing.trim && <p className="text-xs text-muted">{listing.trim}</p>}
        <div className="mt-3 flex items-center justify-between">
          <span className="font-mono text-lg font-semibold text-amber">{centsToDisplay(listing.asking_price)}</span>
          {listing.mileage != null && (
            <span className="readout text-xs text-muted">{listing.mileage.toLocaleString()} mi</span>
          )}
        </div>
      </div>
    </Link>
  )
}
