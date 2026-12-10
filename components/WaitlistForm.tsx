'use client'

import { useState, FormEvent } from 'react'
import { Loader2, CheckCircle2 } from 'lucide-react'
import { SOUTH_FLORIDA_CITIES } from '@/lib/cities'

export default function WaitlistForm() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [level, setLevel] = useState('')
  const [city, setCity] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [joined, setJoined] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, level, city }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not join the list.')
      setJoined(true)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (joined) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-card border border-amber/30 bg-amber/5 p-8 text-center">
        <CheckCircle2 className="h-8 w-8 text-amber" />
        <h3 className="font-grotesk text-lg font-semibold text-ink">You&apos;re on the list</h3>
        <p className="max-w-sm text-sm text-muted">
          We&apos;ll email you the moment a chess night lands near you. Check your inbox for a confirmation.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4 rounded-card border border-line bg-panel p-6">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Name"
        required
        className="field-input"
      />
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
        required
        className="field-input"
      />
      <input
        type="tel"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder="Phone number"
        required
        className="field-input"
      />
      <select value={level} onChange={(e) => setLevel(e.target.value)} required className="field-input">
        <option value="" disabled>
          Chess level
        </option>
        <option value="beginner">Beginner</option>
        <option value="intermediate">Intermediate</option>
        <option value="expert">Expert</option>
      </select>
      <select value={city} onChange={(e) => setCity(e.target.value)} className="field-input">
        <option value="">Nearest city (optional)</option>
        {SOUTH_FLORIDA_CITIES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
        <option value="Other">Other</option>
      </select>
      {error && <p className="font-mono text-xs text-amber">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-sm bg-amber font-semibold text-bg transition hover:opacity-90 disabled:opacity-60"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Join the list'}
      </button>
    </form>
  )
}
