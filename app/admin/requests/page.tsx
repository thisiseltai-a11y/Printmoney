import { listAllRequestsForAdmin } from '@/lib/adminMarketplace'
import { getCategoriesByIds } from '@/lib/categories'
import { getUsernamesByIds } from '@/lib/userProfiles'
import { closeRequestAction } from './actions'

export const dynamic = 'force-dynamic'

export default async function AdminRequestsPage() {
  const requests = await listAllRequestsForAdmin(150)
  const [categories, usernames] = await Promise.all([
    getCategoriesByIds(requests.map((r) => r.categoryId)),
    getUsernamesByIds(requests.map((r) => r.consumerId)),
  ])

  return (
    <div>
      <h2 className="font-grotesk text-lg font-semibold text-ink">Requests</h2>
      <p className="mt-1 text-sm text-muted">{requests.length} total.</p>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[700px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted/70">
              <th className="py-2 pr-4">Consumer</th>
              <th className="py-2 pr-4">Category</th>
              <th className="py-2 pr-4">ZIP</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4">Published</th>
              <th className="py-2 pr-4" />
            </tr>
          </thead>
          <tbody>
            {requests.map((r) => (
              <tr key={r.id} className="border-b border-line/60">
                <td className="py-2 pr-4 text-ink">{usernames.get(r.consumerId) ?? r.consumerId.slice(0, 8)}</td>
                <td className="py-2 pr-4 text-ink">{categories.get(r.categoryId)?.name ?? r.categoryId}</td>
                <td className="py-2 pr-4 text-muted">{r.zip}</td>
                <td className="py-2 pr-4 text-muted">{r.status}</td>
                <td className="py-2 pr-4 text-muted">{new Date(r.publishedAt).toLocaleDateString()}</td>
                <td className="py-2 pr-4">
                  {(r.status === 'active' || r.status === 'pending_reconfirmation') && (
                    <form action={closeRequestAction}>
                      <input type="hidden" name="requestId" value={r.id} />
                      <button type="submit" className="text-xs font-medium text-critical hover:underline">
                        Close
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
