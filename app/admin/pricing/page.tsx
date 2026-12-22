import { getSubscriptionPlans } from '@/lib/subscriptions'
import { getMonetizationMode } from '@/lib/platformSettings'
import { updatePlanPricingAction } from './actions'
import { updateMonetizationModeAction } from '../actions'

export const dynamic = 'force-dynamic'

export default async function AdminPricingPage() {
  const [plans, mode] = await Promise.all([getSubscriptionPlans(true), getMonetizationMode()])

  return (
    <div>
      <h2 className="font-grotesk text-lg font-semibold text-ink">Pricing</h2>
      <p className="mt-1 text-sm text-muted">
        These numbers drive the {`/for-businesses`} page, the allowance enforced in messaging, and the price
        charged at Stripe Checkout (test mode) — a change here takes effect on the very next checkout, no Stripe
        dashboard sync needed.
      </p>

      <div className="mt-4 rounded-card border border-line bg-white p-4">
        <p className="text-sm font-semibold text-ink">Incoming-message monetization mode</p>
        <p className="mt-1 text-xs text-muted">
          Mode A: only business-initiated conversations use a business&apos;s allowance. Mode B: both directions do.
        </p>
        <form action={updateMonetizationModeAction} className="mt-2 flex items-center gap-2">
          <select name="mode" defaultValue={mode} className="field-input w-auto py-1.5 text-sm">
            <option value="A">Mode A</option>
            <option value="B">Mode B</option>
          </select>
          <button type="submit" className="rounded-sm border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent/50">
            Save
          </button>
        </form>
      </div>

      <div className="mt-4 space-y-3">
        {plans.map((p) => (
          <form key={p.id} action={updatePlanPricingAction} className="flex flex-wrap items-center gap-3 rounded-card border border-line bg-white p-4">
            <input type="hidden" name="planId" value={p.id} />
            <span className="w-24 text-sm font-semibold text-ink">{p.name}</span>
            <label className="flex items-center gap-1 text-xs text-muted">
              $
              <input type="number" name="priceDollars" min={0} step="0.01" defaultValue={(p.priceCents / 100).toFixed(2)} className="field-input w-24 py-1" />
              /mo
            </label>
            <label className="flex items-center gap-1 text-xs text-muted">
              <input type="number" name="allowance" min={0} defaultValue={p.monthlyConversationAllowance} className="field-input w-20 py-1" />
              conversations/mo
            </label>
            <button type="submit" className="rounded-sm border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent/50">
              Save
            </button>
          </form>
        ))}
      </div>
    </div>
  )
}
