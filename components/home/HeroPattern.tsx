// Faint, decorative chess-piece glyph pattern — hero background only, per
// the brief ("faint chess-piece pattern allowed in the background of the
// hero only").
export default function HeroPattern() {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full text-ink/[0.04]">
      <defs>
        <pattern id="hero-chess-pattern" width="110" height="110" patternUnits="userSpaceOnUse">
          <text x="4" y="46" fontSize="56" fill="currentColor">
            ♞
          </text>
          <text x="58" y="100" fontSize="56" fill="currentColor">
            ♟
          </text>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#hero-chess-pattern)" />
    </svg>
  )
}
