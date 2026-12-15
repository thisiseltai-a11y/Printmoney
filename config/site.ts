// Site-wide settings that aren't secrets — safe to read from NEXT_PUBLIC_*
// env vars.

export const DISCORD_INVITE_URL =
  process.env.NEXT_PUBLIC_DISCORD_INVITE_URL || 'https://discord.gg/your-invite-here'

// Meta/Facebook Pixel — ad-conversion tracking. Blank disables it entirely
// (components/MetaPixel.tsx renders nothing without an ID), so this is safe
// to leave unset in any environment that doesn't need it.
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || ''

// Step 2: the weekly arena's day/time/time-control. Edit these to change the
// schedule — lib/arena.ts's cron job reads them to decide when to create the
// next Lichess arena and with what settings. Day/hour are in UTC so the
// schedule is unambiguous regardless of DST; 8pm US Eastern is UTC-5 (winter)
// / UTC-4 (summer), so this lands at 7-8pm ET depending on the season — close
// enough for a placeholder default, adjust ARENA_HOUR_UTC if you want it exact
// for a specific season.
export const ARENA_DAY_OF_WEEK = 4 // 0 = Sunday ... 4 = Thursday
export const ARENA_HOUR_UTC = 1 // 1:00 UTC = 8pm ET (winter)
export const ARENA_MINUTE_UTC = 0
// Lichess appends " Arena" to whatever name is given here, so this should
// NOT already end in "Arena" (that previously produced "Rokade Weekly
// Arena Arena").
export const ARENA_NAME = 'Rokade Weekly'
export const ARENA_CLOCK_TIME_MINUTES = 5 // 5+0 blitz
export const ARENA_CLOCK_INCREMENT_SECONDS = 0
export const ARENA_DURATION_MINUTES = 60
export const ARENA_RATED = true

// Step 5: weekly prize + eligibility. Matches /rules and /prize-terms, which
// should be edited together with these if the numbers change.
export const PRIZE_AMOUNT_USD = 25
// Anti-abuse minimums checked against the winner's public Lichess profile
// (lib/eligibility.ts) — not a skill bar, just enough to filter out
// same-week throwaway accounts. If the top finisher doesn't clear these, the
// next-highest finisher who does becomes the prize winner instead.
export const PRIZE_MIN_ACCOUNT_AGE_DAYS = 14
export const PRIZE_MIN_RATED_GAMES = 10
// How long a newly-picked prize winner stays "pending" before the site shows
// them as "confirmed". There's no cheating-report/review tooling yet (that's
// explicitly "coming soon" on /rules), so this window elapsing is currently
// the only thing "confirmed" means — it does not imply a human reviewed
// anything. 18+ and the actual payout itself are handled manually by whoever
// contacts the winner, not by anything on the site.
export const PRIZE_PENDING_REVIEW_DAYS = 7
