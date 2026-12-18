import { listAuditLog } from '@/lib/adminDashboard'

// Always live — an admin oversight page should never serve a cached,
// build-time snapshot of the audit log.
export const dynamic = 'force-dynamic'

export default async function AdminAuditPage() {
  const entries = await listAuditLog(100)

  return (
    <section className="rounded-card border border-line bg-panel p-5">
      <h2 className="font-grotesk text-base font-semibold text-ink">Audit log</h2>
      <p className="mb-3 text-xs text-muted/70">Every admin write on this dashboard, newest first.</p>

      {entries.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">No admin actions logged yet.</p>
      ) : (
        <div className="divide-y divide-line text-sm">
          {entries.map((e) => (
            <div key={e.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <span className="w-40 shrink-0 text-xs text-muted">{new Date(e.createdAt).toLocaleString()}</span>
              <span className="shrink-0 rounded-sm border border-line px-2 py-0.5 text-[11px] text-ink">{e.action}</span>
              <span className="text-muted">
                {e.targetType}
                {e.targetId ? ` #${e.targetId}` : ''}
              </span>
              {e.detail && <span className="truncate text-xs text-muted/70">{JSON.stringify(e.detail)}</span>}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
