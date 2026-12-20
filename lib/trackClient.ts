// Shared by every client-side analytics sender (AnalyticsBeacon,
// EngagementTracker, VoteButtons' prediction-selected ping) so there's one
// copy of the fire-and-forget sendBeacon/fetch-keepalive fallback, not
// three near-identical ones. Never awaited, never throws — a tracking
// failure must never be visible to the user or block anything they're
// doing.
export function sendTrackingBeacon(payload: Record<string, unknown>): void {
  try {
    const json = JSON.stringify(payload)
    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
      navigator.sendBeacon('/api/track', new Blob([json], { type: 'application/json' }))
    } else {
      fetch('/api/track', {
        method: 'POST',
        body: json,
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
      }).catch(() => {})
    }
  } catch {
    // best-effort — see top-of-file note
  }
}
