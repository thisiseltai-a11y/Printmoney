import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/server'
import { getRequestsByConsumer, type RequestStatus } from '@/lib/cleaningRequests'
import { getCategoriesByIds } from '@/lib/categories'
import { SITE_NAME } from '@/config/site'
import { updateRequestStatus } from './actions'

export const metadata: Metadata = { title: `My requests: ${SITE_NAME}` }
export const dynamic = 'force-dynamic'

const STATUS_LABELS: Record<RequestStatus, string> = {
  active: 'Active',
  pending_reconfirmation: 'Confirm it\u2019s still active',
  completed: 'Completed',
  closed: 'Closed',
  expired: 'Expired',
}

const STATUS_STYLES: Record<RequestStatus, string> = {
  active: 'bg-accentSoft text-accent',
  pending_reconfirmation: 'bg-amber-100 text-amber-700',
  completed: 'bg-green-100 text-green-700',
  closed: 'bg-panel text-muted',
  expired: 'bg-panel text-muted',
}

export default async function MyRequestsPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/my-requests')

  const requests = await getRequestsByConsumer(user.id)
  const categories = await getCategoriesByIds(requests.map((r) => r.categoryId))

  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <div className="flex items-center justify-between">
        <h1 className="font-grotesk text-2xl font-semibold text-ink">My requests</h1>
        <Link href="/post-request" className="text-sm font-medium text-accent hover:underline">
          Post another
        </Link>
      </div>

      {requests.length === 0 ? (
        <div className="mt-6 rounded-card border border-dashed border-line bg-white p-8 text-center">
          <p className="text-sm text-muted">You haven&apos;t posted a request yet.</p>
          <Link href="/post-request" className="mt-3 inline-block rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90">
            Post a request
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {requests.map((r) => {
            const category = categories.get(r.categoryId)
            return (
              <div key={r.id} className="rounded-card border border-line bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-ink">{category?.name ?? 'Cleaning'} · {r.zip}</p>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[r.status]}`}>
                    {STATUS_LABELS[r.status]}
                  </span>
                </div>
                {r.details && <p className="mt-2 text-sm text-muted">{r.details}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href={`/messages?request=${r.id}`}
                    className="rounded-sm border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent/50"
                  >
                    Messages
                  </Link>
                  {(r.status === 'active' || r.status === 'pending_reconfirmation') && (
                    <>
                      <form action={updateRequestStatus}>
                        <input type="hidden" name="requestId" value={r.id} />
                        <input type="hidden" name="status" value="completed" />
                        <button type="submit" className="rounded-sm border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent/50">
                          Mark completed
                        </button>
                      </form>
                      <form action={updateRequestStatus}>
                        <input type="hidden" name="requestId" value={r.id} />
                        <input type="hidden" name="status" value="closed" />
                        <button type="submit" className="rounded-sm border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent/50">
                          Close request
                        </button>
                      </form>
                    </>
                  )}
                  {(r.status === 'closed' || r.status === 'expired') && (
                    <form action={updateRequestStatus}>
                      <input type="hidden" name="requestId" value={r.id} />
                      <input type="hidden" name="status" value="active" />
                      <button type="submit" className="rounded-sm border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent/50">
                        Reopen
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
