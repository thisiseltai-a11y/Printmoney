'use client'

import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { Category } from '@/lib/categories'
import { submitRequest } from '@/app/post-request/actions'

const DRAFT_KEY = 'localhub_draft_request'

const FREQUENCIES: { value: string; label: string }[] = [
  { value: 'one_time', label: 'One-time' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Every 2 weeks' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'not_sure', label: 'Not sure yet' },
]

// Property size as a quick single pick rather than separate bed/bath
// counters — keeps this a required field without slowing the form down.
// Stored in the same `bedrooms` column; bathrooms stays an optional detail.
const PROPERTY_SIZES: { value: string; label: string }[] = [
  { value: '0', label: 'Studio' },
  { value: '1', label: '1 bed' },
  { value: '2', label: '2 bed' },
  { value: '3', label: '3 bed' },
  { value: '4', label: '4+ bed' },
]

// `preferred_date` is a free-text column, so a timeframe label fits it
// without a schema change — nothing downstream parses it as a real date.
const TIMEFRAMES: { value: string; label: string }[] = [
  { value: 'ASAP', label: 'As soon as possible' },
  { value: 'This week', label: 'This week' },
  { value: 'Within 2 weeks', label: 'Within 2 weeks' },
  { value: 'This month', label: 'This month' },
  { value: 'Flexible', label: 'Flexible / no rush' },
]

interface DraftFields {
  categoryId: string
  zip: string
  propertyType: string
  bedrooms: string
  bathrooms: string
  frequency: string
  preferredDate: string
  budgetDollars: string
  openToQuotes: boolean
  details: string
}

function emptyDraft(zip: string): DraftFields {
  return {
    categoryId: '',
    zip,
    propertyType: '',
    bedrooms: '',
    bathrooms: '',
    frequency: 'not_sure',
    preferredDate: '',
    budgetDollars: '',
    openToQuotes: false,
    details: '',
  }
}

export default function PostRequestForm({ categories, isAuthed }: { categories: Category[]; isAuthed: boolean }) {
  const searchParams = useSearchParams()
  const formRef = useRef<HTMLFormElement>(null)
  const [fields, setFields] = useState<DraftFields>(() => emptyDraft(searchParams.get('zip') ?? ''))
  const [showMore, setShowMore] = useState(false)
  const [claiming, setClaiming] = useState(false)

  // Restore a guest's in-progress draft once they're authenticated — see
  // app/post-request/actions.ts's redirect to /signup?return=/post-request?claim=1.
  // Not threaded through the server redirect (unlike the old single
  // prediction+option vote pair this pattern is modeled on) because a
  // request draft is a whole multi-field object.
  useEffect(() => {
    if (searchParams.get('claim') !== '1' || !isAuthed) return
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return
    try {
      const draft = JSON.parse(raw) as DraftFields
      setFields(draft)
      setClaiming(true)
      setTimeout(() => formRef.current?.requestSubmit(), 0)
    } catch {
      // corrupt draft — ignore, let them fill the form fresh
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthed])

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (isAuthed) {
      localStorage.removeItem(DRAFT_KEY)
      return // let the form post to the server action normally
    }
    e.preventDefault()
    localStorage.setItem(DRAFT_KEY, JSON.stringify(fields))
    window.location.href = '/signup?return=' + encodeURIComponent('/post-request?claim=1')
  }

  function update<K extends keyof DraftFields>(key: K, value: DraftFields[K]) {
    setFields((f) => ({ ...f, [key]: value }))
  }

  if (claiming) {
    return <p className="py-10 text-center text-sm text-muted">Finishing your request…</p>
  }

  return (
    <form ref={formRef} action={submitRequest} onSubmit={onSubmit} className="space-y-5">
      <div>
        <label className="mb-1 block text-xs font-medium text-muted">What do you need?</label>
        {categories.length === 0 ? (
          <p className="text-sm text-muted">Categories will appear here once the marketplace database is connected.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {categories.map((c) => (
              <label
                key={c.id}
                className={`flex cursor-pointer items-center justify-center rounded-sm border px-3 py-2.5 text-center text-sm font-medium transition ${
                  fields.categoryId === String(c.id) ? 'border-accent bg-accentSoft text-accent' : 'border-line bg-white text-ink'
                }`}
              >
                <input
                  type="radio"
                  name="categoryId"
                  value={c.id}
                  checked={fields.categoryId === String(c.id)}
                  onChange={() => update('categoryId', String(c.id))}
                  className="sr-only"
                  required
                />
                {c.name}
              </label>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="zip" className="mb-1 block text-xs font-medium text-muted">
            ZIP code
          </label>
          <input
            id="zip"
            name="zip"
            type="text"
            inputMode="numeric"
            maxLength={5}
            required
            value={fields.zip}
            onChange={(e) => update('zip', e.target.value.replace(/[^0-9]/g, ''))}
            className="field-input"
          />
        </div>
        <div>
          <label htmlFor="frequency" className="mb-1 block text-xs font-medium text-muted">
            How often?
          </label>
          <select
            id="frequency"
            name="frequency"
            value={fields.frequency}
            onChange={(e) => update('frequency', e.target.value)}
            className="field-input"
          >
            {FREQUENCIES.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="bedrooms" className="mb-1 block text-xs font-medium text-muted">
            Property size
          </label>
          <select
            id="bedrooms"
            name="bedrooms"
            required
            value={fields.bedrooms}
            onChange={(e) => update('bedrooms', e.target.value)}
            className="field-input"
          >
            <option value="" disabled>
              Select size
            </option>
            {PROPERTY_SIZES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="preferredDate" className="mb-1 block text-xs font-medium text-muted">
            Preferred timeframe
          </label>
          <select
            id="preferredDate"
            name="preferredDate"
            required
            value={fields.preferredDate}
            onChange={(e) => update('preferredDate', e.target.value)}
            className="field-input"
          >
            <option value="" disabled>
              Select timeframe
            </option>
            {TIMEFRAMES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setShowMore((v) => !v)}
        className="flex items-center gap-1 text-sm font-medium text-accent"
      >
        {showMore ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        {showMore ? 'Hide extra details' : 'Add more details (optional, helps businesses respond faster)'}
      </button>

      {showMore && (
        <div className="space-y-4 rounded-card border border-line bg-panel/60 p-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="propertyType" className="mb-1 block text-xs font-medium text-muted">
                Property type
              </label>
              <select
                id="propertyType"
                name="propertyType"
                value={fields.propertyType}
                onChange={(e) => update('propertyType', e.target.value)}
                className="field-input"
              >
                <option value="">Any</option>
                <option value="house">House</option>
                <option value="apartment">Apartment</option>
                <option value="condo">Condo</option>
                <option value="office">Office</option>
              </select>
            </div>
            <div>
              <label htmlFor="bathrooms" className="mb-1 block text-xs font-medium text-muted">
                Bathrooms (optional)
              </label>
              <input
                id="bathrooms"
                name="bathrooms"
                type="number"
                min={0}
                max={20}
                value={fields.bathrooms}
                onChange={(e) => update('bathrooms', e.target.value)}
                className="field-input"
              />
            </div>
          </div>

          <div>
            <label htmlFor="budgetDollars" className="mb-1 block text-xs font-medium text-muted">
              Budget (optional)
            </label>
            <input
              id="budgetDollars"
              name="budgetDollars"
              type="number"
              min={0}
              placeholder="$"
              value={fields.budgetDollars}
              onChange={(e) => update('budgetDollars', e.target.value)}
              className="field-input"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              name="openToQuotes"
              checked={fields.openToQuotes}
              onChange={(e) => update('openToQuotes', e.target.checked)}
              className="h-4 w-4 accent-accent"
            />
            I&apos;m open to businesses quoting a price before we talk
          </label>

          <div>
            <label htmlFor="details" className="mb-1 block text-xs font-medium text-muted">
              Anything else? (optional)
            </label>
            <textarea
              id="details"
              name="details"
              rows={3}
              maxLength={1000}
              value={fields.details}
              onChange={(e) => update('details', e.target.value)}
              className="field-input h-auto resize-none py-3"
            />
          </div>
        </div>
      )}

      <button type="submit" className="w-full rounded-sm bg-accent py-3 font-semibold text-white transition hover:opacity-90">
        Post my request
      </button>
      <p className="text-center text-xs text-muted/80">Free. No account needed to start — we&apos;ll ask you to sign in to publish it.</p>
    </form>
  )
}
