import Link from 'next/link'
import { Trophy } from 'lucide-react'

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-accent/10">
        <Trophy className="h-7 w-7 text-accent" />
      </div>
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">That page doesn&apos;t exist. The link might be wrong.</p>
      <Link href="/" className="mt-6 rounded-sm bg-accent px-6 py-3 font-semibold text-bg transition hover:opacity-90">
        Back home
      </Link>
    </main>
  )
}
