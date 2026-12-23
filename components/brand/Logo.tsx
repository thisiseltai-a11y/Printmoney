// Naboroo brand mark — a single source of truth for the icon (rounded
// green square, white house+smile glyph) and wordmark, so every usage
// (nav, footer, auth pages, admin) stays pixel-identical.

const ICON_PATHS = {
  roof: 'M13 60 Q4 60 10 49 L60 13 L110 49 Q116 60 107 60',
  wall: { x: 33, y: 40, width: 54, height: 58, rx: 13 },
  smile: 'M43 74 Q60 96 77 74',
}

export function LogoIcon({
  size = 32,
  rounded = true,
}: {
  size?: number
  rounded?: boolean
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label="Naboroo"
    >
      {rounded && <rect width="120" height="120" rx="26" fill="#167A52" />}
      <path
        d={ICON_PATHS.roof}
        stroke="#fff"
        strokeWidth={9}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x={ICON_PATHS.wall.x}
        y={ICON_PATHS.wall.y}
        width={ICON_PATHS.wall.width}
        height={ICON_PATHS.wall.height}
        rx={ICON_PATHS.wall.rx}
        stroke="#fff"
        strokeWidth={9}
        fill="none"
      />
      <path
        d={ICON_PATHS.smile}
        stroke="#fff"
        strokeWidth={9}
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function Wordmark({
  size = 22,
  color = '#153B30',
}: {
  size?: number
  color?: string
}) {
  return (
    <span
      style={{
        fontSize: size,
        fontWeight: 800,
        letterSpacing: '-0.02em',
        color,
        fontFamily:
          'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif',
      }}
    >
      naboroo
    </span>
  )
}

export default function Logo({
  size = 32,
  showWordmark = true,
  wordmarkColor,
  className,
}: {
  size?: number
  showWordmark?: boolean
  wordmarkColor?: string
  className?: string
}) {
  return (
    <span
      className={className}
      style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.3 }}
    >
      <LogoIcon size={size} />
      {showWordmark && <Wordmark size={size * 0.66} color={wordmarkColor} />}
    </span>
  )
}
