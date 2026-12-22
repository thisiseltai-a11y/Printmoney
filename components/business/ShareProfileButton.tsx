'use client'

import { useState } from 'react'
import { Check, Share2 } from 'lucide-react'

export default function ShareProfileButton({ businessId }: { businessId: number }) {
  const [copied, setCopied] = useState(false)

  async function onClick() {
    const url = `${window.location.origin}/businesses/${businessId}`
    try {
      if (navigator.share) {
        await navigator.share({ url })
        return
      }
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // user cancelled the native share sheet, or clipboard access was
      // denied — either way there's nothing useful to show them
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex shrink-0 items-center gap-1.5 rounded-sm border border-line px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent/50"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-accent" /> : <Share2 className="h-3.5 w-3.5" />}
      {copied ? 'Link copied' : 'Share profile'}
    </button>
  )
}
