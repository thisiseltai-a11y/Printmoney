// `message` is a raw diagnostic string from the data layer (e.g. fdFetch in
// lib/footballData.ts) — already logged server-side via console.error at the
// source. It can contain the upstream provider's name, URL path and raw
// JSON body, so it's useful in server logs but not something to show a
// visitor. Map it to a short, honest, user-facing line instead; a 429 gets
// its own wording since "try again in a bit" is actually true for that one.
function friendlyMessage(message: string): string {
  if (/\b429\b/.test(message)) {
    return "Live data hit the provider's rate limit — this refreshes automatically, try again in a minute."
  }
  return "Couldn't load this right now. Try refreshing in a moment."
}

export default function FetchError({ message }: { message: string }) {
  return (
    <p
      className="rounded-sm border border-red-400/30 bg-red-400/10 px-3 py-2 text-xs text-red-400"
      title={message}
    >
      {friendlyMessage(message)}
    </p>
  )
}
