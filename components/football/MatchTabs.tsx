'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'

type TabKey = 'overview' | 'predictions' | 'stats' | 'chat'

const TABS: { key: TabKey; label: string }[] = [
  { key: 'overview', label: 'Match' },
  { key: 'predictions', label: 'Predictions' },
  { key: 'stats', label: 'Insights' },
  { key: 'chat', label: 'Chat' },
]

// Desktop: two columns — Match/Predictions/Stats tabs in the main column
// (~65%), chat always visible alongside (~35%), never tabbed away. Mobile:
// one column, all four as tabs (chat included), since there's no room for
// a persistent side panel.
export default function MatchTabs({
  overview,
  predictions,
  stats,
  chat,
}: {
  overview: React.ReactNode
  predictions: React.ReactNode
  stats: React.ReactNode
  chat: React.ReactNode
}) {
  const searchParams = useSearchParams()
  const initial = searchParams.get('tab')
  const [activeTab, setActiveTab] = useState<TabKey>(
    initial === 'predictions' || initial === 'stats' || initial === 'chat' ? initial : 'overview'
  )

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <div className="min-w-0 lg:w-[65%]">
        <div className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`shrink-0 border-b-2 px-3 py-2 text-sm font-medium transition ${
                tab.key === 'chat' ? 'lg:hidden' : ''
              } ${activeTab === tab.key ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {activeTab === 'overview' && overview}
        {activeTab === 'predictions' && predictions}
        {activeTab === 'stats' && stats}
      </div>

      <div className={`min-h-[420px] lg:w-[35%] ${activeTab === 'chat' ? 'block' : 'hidden lg:block'}`}>
        <div className="sticky top-20 rounded-card border border-line bg-panel p-4" style={{ height: 520 }}>
          {chat}
        </div>
      </div>
    </div>
  )
}
