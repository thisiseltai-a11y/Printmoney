'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Bell, Menu, Search, User } from 'lucide-react'

interface SearchResults {
  players: { id: number; name: string; teamName: string | null; teamCrest: string | null }[]
  teams: { id: number; name: string; crest: string | null }[]
  leagues: { code: string; name: string }[]
}

const EMPTY_RESULTS: SearchResults = { players: [], teams: [], leagues: [] }

function SearchBox() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResults>(EMPTY_RESULTS)
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults(EMPTY_RESULTS)
      return
    }
    const timeout = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query)}`)
        .then((res) => res.json())
        .then((data: SearchResults) => setResults(data))
        .catch(() => setResults(EMPTY_RESULTS))
    }, 300)
    return () => clearTimeout(timeout)
  }, [query])

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  const hasResults = results.players.length > 0 || results.teams.length > 0 || results.leagues.length > 0

  return (
    <div ref={containerRef} className="relative hidden w-full max-w-sm sm:block">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        type="text"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        placeholder="Search players, teams, or matches…"
        className="field-input w-full pl-9 text-sm"
      />

      {open && query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-40 mt-2 max-h-96 overflow-y-auto rounded-sm border border-line bg-panel shadow-card-hover">
          {!hasResults ? (
            <p className="px-4 py-4 text-sm text-muted">No results for &quot;{query}&quot;.</p>
          ) : (
            <div className="divide-y divide-line">
              {results.teams.length > 0 && (
                <div className="p-2">
                  <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted/70">Teams</p>
                  {results.teams.map((t) => (
                    <Link
                      key={t.id}
                      href={`/teams/${t.id}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-ink hover:bg-raised"
                    >
                      {t.crest ? (
                        <Image src={t.crest} alt="" width={18} height={18} className="h-[18px] w-[18px] object-contain" unoptimized />
                      ) : (
                        <div className="h-[18px] w-[18px] rounded-full bg-raised" />
                      )}
                      {t.name}
                    </Link>
                  ))}
                </div>
              )}
              {results.players.length > 0 && (
                <div className="p-2">
                  <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted/70">Players</p>
                  {results.players.map((p) => (
                    <Link
                      key={p.id}
                      href={`/compare?ids=${p.id}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center justify-between rounded-sm px-2 py-1.5 text-sm text-ink hover:bg-raised"
                    >
                      <span>{p.name}</span>
                      <span className="text-xs text-muted">{p.teamName ?? ''}</span>
                    </Link>
                  ))}
                </div>
              )}
              {results.leagues.length > 0 && (
                <div className="p-2">
                  <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted/70">Leagues</p>
                  {results.leagues.map((l) => (
                    <Link
                      key={l.code}
                      href={`/leagues/${l.code}`}
                      onClick={() => setOpen(false)}
                      className="block rounded-sm px-2 py-1.5 text-sm text-ink hover:bg-raised"
                    >
                      {l.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function NotificationsBell() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        className="flex h-9 w-9 items-center justify-center rounded-sm text-muted hover:bg-raised hover:text-ink"
      >
        <Bell className="h-5 w-5" />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-2 w-64 rounded-sm border border-line bg-panel p-4 shadow-card-hover">
          <p className="text-sm text-muted">No notifications yet.</p>
        </div>
      )}
    </div>
  )
}

export default function Topbar({
  userEmail,
  username,
  season,
  onMenuClick,
}: {
  userEmail: string | null
  username: string | null
  season: number
  onMenuClick: () => void
}) {
  return (
    <header className="sticky top-0 z-30 flex h-12 items-center gap-2 border-b border-line bg-panel/90 px-3 backdrop-blur sm:h-16 sm:gap-3 sm:px-6">
      <button
        onClick={onMenuClick}
        aria-label="Open menu"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm text-muted hover:bg-raised hover:text-ink sm:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      <Image
        src="/brand/logo-mark.png"
        alt="BackYourTake"
        width={1838}
        height={301}
        className="h-4 w-auto sm:hidden"
      />

      <span className="hidden shrink-0 rounded-sm border border-line bg-raised px-3 py-1.5 text-xs font-medium text-muted lg:inline-block">
        Season {season}/{season + 1}
      </span>

      <SearchBox />

      <div className="ml-auto flex shrink-0 items-center gap-2">
        {userEmail && <NotificationsBell />}
        {userEmail ? (
          <Link
            href={username ? `/u/${username}` : '/account'}
            className="flex items-center gap-2 rounded-sm border border-line bg-raised px-3 py-2 text-sm text-ink transition hover:border-accent/50"
          >
            <User className="h-4 w-4 text-muted" />
            <span className="max-w-[10rem] truncate">{username ?? userEmail}</span>
          </Link>
        ) : (
          <>
            <Link
              href="/login"
              className="hidden rounded-sm border border-line px-4 py-2 text-sm font-semibold text-ink transition hover:border-accent/50 sm:inline-block"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-bg transition hover:opacity-90"
            >
              Sign up
            </Link>
          </>
        )}
      </div>
    </header>
  )
}
