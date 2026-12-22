import { listAllBusinesses } from '@/lib/businesses'
import { getSubscriptionPlans, getSubscriptionStatusesByBusinessIds } from '@/lib/subscriptions'
import { toggleVerificationAction, grantComplimentaryAction, revokeComplimentaryAction } from './actions'

export const dynamic = 'force-dynamic'

export default async function AdminBusinessesPage() {
  const [businesses, plans] = await Promise.all([listAllBusinesses(200), getSubscriptionPlans()])
  const statuses = await getSubscriptionStatusesByBusinessIds(businesses.map((b) => b.id))

  return (
    <div>
      <h2 className="font-grotesk text-lg font-semibold text-ink">Businesses</h2>
      <p className="mt-1 text-sm text-muted">{businesses.length} registered.</p>

      <div className="mt-4 space-y-3">
        {businesses.map((b) => {
          const status = statuses.get(b.id)
          return (
            <div key={b.id} className="rounded-card border border-line bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink">{b.businessName}</p>
                  <p className="text-xs text-muted">
                    {b.zip ?? 'No ZIP set'} · {b.verificationStatus}
                  </p>
                </div>
                <form action={toggleVerificationAction}>
                  <input type="hidden" name="businessId" value={b.id} />
                  <input type="hidden" name="nextStatus" value={b.verificationStatus === 'verified' ? 'unverified' : 'verified'} />
                  <button type="submit" className="rounded-sm border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent/50">
                    {b.verificationStatus === 'verified' ? 'Unverify' : 'Verify'}
                  </button>
                </form>
              </div>

              {status?.isComplimentary && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-sm bg-accentSoft px-3 py-2">
                  <p className="text-xs font-medium text-accent">
                    Founding-business comp active ({status.planName}) until{' '}
                    {new Date(status.complimentaryUntil as string).toLocaleDateString()}
                  </p>
                  <form action={revokeComplimentaryAction}>
                    <input type="hidden" name="businessId" value={b.id} />
                    <button type="submit" className="rounded-sm border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink hover:border-critical/50">
                      Revoke
                    </button>
                  </form>
                </div>
              )}

              <form action={grantComplimentaryAction} className="mt-3 flex flex-wrap items-center gap-2">
                <input type="hidden" name="businessId" value={b.id} />
                <span className="text-xs text-muted">Grant complimentary:</span>
                <select name="planKey" className="field-input w-auto py-1 text-xs">
                  {plans.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <input type="number" name="days" defaultValue={30} min={1} max={365} className="field-input w-20 py-1 text-xs" />
                <span className="text-xs text-muted">days</span>
                <button type="submit" className="rounded-sm border border-line px-3 py-1 text-xs font-medium text-ink hover:border-accent/50">
                  {status?.isComplimentary ? 'Extend' : 'Grant'}
                </button>
              </form>
            </div>
          )
        })}
      </div>
    </div>
  )
}
