// Brand wordmark: "BACKYOUR" in primary text, "TAKE" in accent blue, bold
// and slightly italicized per the brand spec. `className` sets size only —
// weight/style/color are fixed here so every usage stays on-brand.
export default function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`font-grotesk font-bold italic tracking-tight ${className}`}>
      <span className="text-ink">BACKYOUR</span>
      <span className="text-accent">TAKE</span>
    </span>
  )
}
