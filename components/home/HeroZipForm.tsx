'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { isValidZip } from '@/lib/geo'

export default function HeroZipForm() {
  const router = useRouter()
  const [zip, setZip] = useState('')
  const [error, setError] = useState<string | null>(null)

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!isValidZip(zip)) {
      setError('Enter a 5-digit ZIP code.')
      return
    }
    router.push(`/post-request?zip=${encodeURIComponent(zip.trim())}`)
  }

  return (
    <form onSubmit={onSubmit} className="w-full max-w-md">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          inputMode="numeric"
          maxLength={5}
          value={zip}
          onChange={(e) => {
            setZip(e.target.value.replace(/[^0-9]/g, ''))
            setError(null)
          }}
          placeholder="Enter your ZIP code"
          aria-label="ZIP code"
          className="field-input flex-1 border-line bg-white"
        />
        <button
          type="submit"
          className="flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-sm bg-accent px-5 text-sm font-semibold text-white transition hover:opacity-90"
        >
          Get started
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-critical">{error}</p>}
    </form>
  )
}
