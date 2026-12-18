'use client'

import { useState } from 'react'
import { Share2 } from 'lucide-react'

// Native share sheet on mobile (where most organic traffic lands), falling
// back to copy-link everywhere else — one component so every card/page that
// needs a share action behaves the same way.
export default function ShareButton({ url, title, className = '' }: { url: string; title: string; className?: string }) {
  const [copied, setCopied] = useState(false)

  async function handleShare() {
    const fullUrl = typeof window !== 'undefined' ? new URL(url, window.location.origin).toString() : url
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url: fullUrl })
        return
      } catch {
        // User cancelled the share sheet, or the browser rejected it —
        // fall through to copy-link rather than failing silently.
      }
    }
    try {
      await navigator.clipboard.writeText(fullUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard API unavailable (e.g. insecure context) — nothing more to
      // do without a visible fallback UI this component doesn't own.
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className={`inline-flex items-center gap-1 text-muted transition hover:text-accent ${className}`}
    >
      <Share2 className="h-3.5 w-3.5" /> {copied ? 'Copied!' : 'Share'}
    </button>
  )
}
