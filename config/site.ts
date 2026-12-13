// Site-wide settings that aren't secrets — safe to read from NEXT_PUBLIC_*
// env vars. This is also where Step 2's tournament day/time/time-control
// config will live once the weekly arena job is built.

export const DISCORD_INVITE_URL =
  process.env.NEXT_PUBLIC_DISCORD_INVITE_URL || 'https://discord.gg/your-invite-here'
