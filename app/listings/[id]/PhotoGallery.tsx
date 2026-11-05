'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Car } from 'lucide-react'

export default function PhotoGallery({ photos, title }: { photos: string[]; title: string }) {
  const [active, setActive] = useState(0)

  return (
    <div className="overflow-hidden rounded-card border border-line bg-panel">
      <div className="relative flex aspect-[4/3] items-center justify-center bg-raised">
        {photos[active] ? (
          <Image
            src={photos[active]}
            alt={title}
            fill
            sizes="(min-width: 1024px) 500px, 100vw"
            priority
            className="object-cover"
          />
        ) : (
          <Car className="h-14 w-14 text-muted" />
        )}
      </div>
      {photos.length > 1 && (
        <div className="flex gap-2 overflow-x-auto p-3">
          {photos.map((p, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setActive(i)}
              className={`relative h-16 w-20 shrink-0 overflow-hidden rounded-sm border transition ${
                i === active ? 'border-amber' : 'border-transparent opacity-70 hover:opacity-100'
              }`}
            >
              <Image src={p} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
