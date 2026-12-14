// Site-wide settings that aren't secrets — safe to read from NEXT_PUBLIC_*
// env vars.

export const DISCORD_INVITE_URL =
  process.env.NEXT_PUBLIC_DISCORD_INVITE_URL || 'https://discord.gg/your-invite-here'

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
