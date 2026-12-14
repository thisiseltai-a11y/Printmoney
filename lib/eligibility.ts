import { PRIZE_MIN_ACCOUNT_AGE_DAYS, PRIZE_MIN_RATED_GAMES } from '@/config/site'

export interface EligibilityResult {
  eligible: boolean
  reason?: string
}

// Public, unauthenticated Lichess profile fields (confirmed against the
// lichess-org/api OpenAPI schema): tosViolation/disabled only appear on the
// response when true, count.rated is the player's rated-games count.
export async function checkPrizeEligibility(username: string): Promise<EligibilityResult> {
  const res = await fetch(`https://lichess.org/api/user/${encodeURIComponent(username)}`, {
    headers: { 'User-Agent': 'Rokade (rokadechess.com)' },
    cache: 'no-store',
  })
  if (!res.ok) return { eligible: false, reason: 'Could not verify Lichess account' }
  const data = await res.json()

  if (data?.tosViolation) return { eligible: false, reason: 'Lichess account has an active ToS violation mark' }
  if (data?.disabled) return { eligible: false, reason: 'Lichess account is closed' }

  const accountAgeDays = (Date.now() - (data?.createdAt ?? 0)) / 86_400_000
  if (accountAgeDays < PRIZE_MIN_ACCOUNT_AGE_DAYS) {
    return { eligible: false, reason: `Account must be at least ${PRIZE_MIN_ACCOUNT_AGE_DAYS} days old` }
  }

  const ratedGames = data?.count?.rated ?? 0
  if (ratedGames < PRIZE_MIN_RATED_GAMES) {
    return { eligible: false, reason: `Needs at least ${PRIZE_MIN_RATED_GAMES} rated games played` }
  }

  return { eligible: true }
}

// Walks a rank-sorted results list and returns the first (highest-ranked)
// username that clears the eligibility bar, or null if nobody in the
// capped window does. Checked sequentially, not in parallel, out of
// courtesy to Lichess's public API (its own docs ask for one request at a
// time) — fine at this scale since it only runs once per finished arena.
export async function findEligiblePrizeWinner(usernames: string[], maxChecked = 20): Promise<string | null> {
  for (const username of usernames.slice(0, maxChecked)) {
    const result = await checkPrizeEligibility(username)
    if (result.eligible) return username
  }
  return null
}
