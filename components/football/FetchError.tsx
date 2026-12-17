export default function FetchError({ message }: { message: string }) {
  return (
    <p className="rounded-sm border border-red-400/30 bg-red-400/10 px-3 py-2 text-xs text-red-400">{message}</p>
  )
}
