'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { sendMessage } from '@/app/chat/actions'
import type { ChatMessage } from '@/lib/chat'

export default function ChatRoom({
  roomId,
  initialMessages,
  isAuthenticated,
  predictionLabel,
  path,
  viewer,
}: {
  roomId: number
  initialMessages: ChatMessage[]
  isAuthenticated: boolean
  // This viewer's own locked prediction label for this match/prediction, if
  // any — shown beside their own messages once posted (real matches post
  // with their actual recorded vote; see the match/prediction page, which
  // resolves every participant's label server-side before render).
  predictionLabel: string | null
  path: string
  // So a message this viewer just sent renders with their real username
  // immediately, instead of the generic fallback used for messages whose
  // author wasn't in the page's initial username lookup.
  viewer: { userId: string; username: string } | null
}) {
  const [messages, setMessages] = useState(initialMessages)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const bottomRef = useRef<HTMLDivElement>(null)
  const seenIds = useRef(new Set(initialMessages.map((m) => m.id)))
  const viewerRef = useRef(viewer)
  viewerRef.current = viewer

  useEffect(() => {
    const supabase = createSupabaseBrowserClient()
    const channel = supabase
      .channel(`room-${roomId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `room_id=eq.${roomId}` },
        (payload) => {
          const row = payload.new as { id: number; user_id: string; body: string; created_at: string }
          if (seenIds.current.has(row.id)) return
          seenIds.current.add(row.id)
          const currentViewer = viewerRef.current
          const username = currentViewer && currentViewer.userId === row.user_id ? currentViewer.username : 'Fan'
          setMessages((prev) => [...prev, { id: row.id, userId: row.user_id, username, body: row.body, createdAt: row.created_at }])
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [roomId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  function submit() {
    const body = draft.trim()
    if (!body) return
    setError(null)
    setDraft('')
    startTransition(async () => {
      const result = await sendMessage(roomId, body)
      if (!result.ok) {
        setError(
          result.reason === 'rate_limited'
            ? 'Slow down a little before posting again.'
            : result.reason === 'too_long'
              ? 'That message is too long.'
              : 'Could not send that message.'
        )
      }
    })
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto px-1 py-2">
        {messages.length === 0 && <p className="py-6 text-center text-sm text-muted">No messages yet — start the conversation.</p>}
        {messages.map((m) => (
          <div key={m.id} className="flex items-start gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-raised text-xs font-semibold text-ink">
              {m.username.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Link href={`/u/${m.username}`} className="text-sm font-semibold text-ink hover:text-accent">
                  {m.username}
                </Link>
                <span className="text-[11px] text-muted/70">
                  {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <p className="break-words text-sm text-ink">{m.body}</p>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {isAuthenticated ? (
        <div className="mt-2 border-t border-line pt-2">
          {predictionLabel && (
            <p className="mb-1.5 text-[11px] text-muted">
              Posting as you — labeled <span className="font-medium text-accent">Predicted {predictionLabel}</span>
            </p>
          )}
          {error && <p className="mb-1.5 text-xs text-critical">{error}</p>}
          <div className="flex items-center gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  submit()
                }
              }}
              maxLength={500}
              placeholder="Join the conversation…"
              className="field-input flex-1 text-sm"
              disabled={pending}
            />
            <button
              type="button"
              onClick={submit}
              disabled={pending || !draft.trim()}
              className="rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-bg transition hover:opacity-90 disabled:opacity-50"
            >
              Send
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-2 border-t border-line pt-3 text-center">
          <Link
            href={`/login?return=${encodeURIComponent(path)}`}
            className="text-sm font-medium text-accent hover:underline"
          >
            Sign in to join the conversation
          </Link>
        </div>
      )}
    </div>
  )
}
