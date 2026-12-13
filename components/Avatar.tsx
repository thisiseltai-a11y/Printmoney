// Lichess has no user avatar/profile-photo API — this generates a stable
// colored initials circle from the username instead (same username always
// gets the same color/initials).
const PALETTE = ['#4D96FF', '#FF6B6B', '#FFB84D', '#6BCB77', '#C780FA', '#4DD0E1', '#FF8FA3', '#8C9EFF']

function hashString(str: string): number {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0
  }
  return hash
}

export function avatarColor(username: string): string {
  return PALETTE[hashString(username) % PALETTE.length]
}

export default function Avatar({ username, size = 32 }: { username: string; size?: number }) {
  const initials = username.slice(0, 2).toUpperCase()
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full font-grotesk font-semibold text-white"
      style={{ width: size, height: size, backgroundColor: avatarColor(username), fontSize: size * 0.4 }}
      aria-hidden
    >
      {initials}
    </div>
  )
}
