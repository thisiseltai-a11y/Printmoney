'use client'

import { useEffect, useRef, useState } from 'react'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { sendMessageAction } from '@/app/messages/[id]/actions'

interface ThreadMessage {
  id: number
  senderId: string
  body: string
  createdAt: string
}

export default function MessageThread({
  conversationId,
  initialMessages,
  currentUserId,
}: {
  conversationId: number
  initialMessages: ThreadMessage[]
  currentUserId: string
}) {
  const [messages, setMessages] = useState(initialMessages)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const supabase = createSupabaseBrowserClient()
    const channel = supabase
      .channel(`conversation-${conversationId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'marketplace_messages', filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const row = payload.new as { id: number; sender_id: string; body: string; created_at: string }
          setMessages((prev) => (prev.some((m) => m.id === row.id) ? prev : [...prev, { id: row.id, senderId: row.sender_id, body: row.body, createdAt: row.created_at }]))
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [conversationId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const body = draft.trim()
    if (!body || sending) return
    setSending(true)
    const formData = new FormData()
    formData.set('conversationId', String(conversationId))
    formData.set('body', body)
    setDraft('')
    try {
      await sendMessageAction(formData)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex h-[60vh] flex-col">
      <div className="flex-1 space-y-2 overflow-y-auto pr-1">
        {messages.length === 0 && <p className="py-8 text-center text-sm text-muted">Say hello to get started.</p>}
        {messages.map((m) => {
          const mine = m.senderId === currentUserId
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] rounded-card px-3.5 py-2 text-sm ${mine ? 'bg-accent text-white' : 'bg-panel text-ink'}`}>
                {m.body}
              </div>
            </div>
          )
        })}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={onSubmit} className="mt-3 flex gap-2 border-t border-line pt-3">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Write a message…"
          maxLength={4000}
          className="field-input flex-1"
        />
        <button type="submit" disabled={sending || !draft.trim()} className="rounded-sm bg-accent px-4 text-sm font-semibold text-white disabled:opacity-50">
          Send
        </button>
      </form>
    </div>
  )
}
