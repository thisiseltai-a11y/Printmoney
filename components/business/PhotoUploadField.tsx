'use client'

import { useRef, useState, useTransition } from 'react'
import Image from 'next/image'
import { Upload } from 'lucide-react'

// A single image-upload control bound to a server action. The action takes
// the whole FormData (so it can also read businessId server-side via the
// current user) — this component just renders the picker + preview and
// submits on file choice, no separate "save" step.
export default function PhotoUploadField({
  action,
  currentUrl,
  label,
  shape = 'square',
}: {
  action: (formData: FormData) => Promise<void>
  currentUrl: string | null
  label: string
  shape?: 'square' | 'wide' | 'grid'
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [pending, startTransition] = useTransition()
  const [preview, setPreview] = useState<string | null>(null)

  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setPreview(URL.createObjectURL(file))
    const formData = new FormData()
    formData.set('file', file)
    startTransition(() => {
      action(formData)
    })
  }

  const src = preview ?? currentUrl
  const dimensionClass = shape === 'wide' ? 'aspect-[3/1] w-full' : shape === 'grid' ? 'aspect-square w-full' : 'h-20 w-20'

  return (
    <div>
      {label && <p className="mb-1 block text-xs font-medium text-muted">{label}</p>}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={pending}
        className={`${dimensionClass} relative flex items-center justify-center overflow-hidden rounded-card border border-dashed border-line bg-panel text-muted hover:border-accent/50 disabled:opacity-60`}
      >
        {src ? (
          <Image src={src} alt={label} fill unoptimized className="object-cover" />
        ) : (
          <Upload className="h-5 w-5" />
        )}
      </button>
      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={onChange} />
      {pending && <p className="mt-1 text-xs text-muted">Uploading…</p>}
    </div>
  )
}
