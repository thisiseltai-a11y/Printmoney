// Read-only overlay onto Polymarket's public Gamma API
// (https://gamma-api.polymarket.com) — a public, no-auth prediction market.
// This is display of real public market data (implied probabilities), never
// a wagering flow: no account linking, no order placement.
//
// IMPORTANT — unverified against a live response: this sandbox's network
// policy blocks gamma-api.polymarket.com (same restriction that blocks
// football-data.org and va.vercel-scripts.com elsewhere in this project —
// confirmed via a web-fetch attempt during planning), so this was written
// from Polymarket's documented shape, not a response actually seen here. It
// must be smoke-tested against a real request after deploy. Everything below
// is defensive and degrades to `null` on any mismatch or failure rather than
// guessing, so a bad assumption here fails safe (falls back to the
// model-based estimate in lib/matchPrediction.ts) instead of showing a wrong
// number.
//
// Coverage is expected to be thin: Polymarket only reliably has markets for
// marquee matches, so callers should only look up matches flagged by
// isFeaturedMatch() (lib/footballDataSync.ts) — this also keeps call volume
// low against a public, unauthenticated API.
import { isFeaturedMatch } from './footballDataSync'

const GAMMA_BASE_URL = 'https://gamma-api.polymarket.com'
const MATCH_WINDOW_MS = 3 * 24 * 60 * 60 * 1000 // ±3 days around kickoff

export function polymarketConfigured(): boolean {
  return process.env.POLYMARKET_DISABLED !== 'true'
}

export interface PolymarketOdds {
  homePct: number
  drawPct: number
  awayPct: number
  url: string
}

interface GammaMarket {
  question?: string
  slug?: string
  outcomes?: string | string[]
  outcomePrices?: string | string[]
  startDate?: string
  endDate?: string
  closed?: boolean
  active?: boolean
}

interface GammaEvent {
  title?: string
  slug?: string
  startDate?: string
  endDate?: string
  markets?: GammaMarket[]
}

function normalizeTeamName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(fc|cf|afc|club|de futbol|football club)\b/g, '')
    .replace(/[^a-z0-9\s]/g, '')
    .trim()
}

// The most distinctive word in a team's name (e.g. "Manchester United FC" ->
// "manchester"), used for loose substring matching against free-text market
// titles — there's no shared ID between football-data.org and Polymarket.
function keyToken(teamName: string): string {
  const normalized = normalizeTeamName(teamName)
  const words = normalized.split(/\s+/).filter(Boolean)
  return words.sort((a, b) => b.length - a.length)[0] ?? normalized
}

function parseMaybeJsonArray(value: string | string[] | undefined): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function withinWindow(candidateIso: string | undefined, kickoffIso: string): boolean {
  if (!candidateIso) return false
  const candidate = new Date(candidateIso).getTime()
  const kickoff = new Date(kickoffIso).getTime()
  if (Number.isNaN(candidate) || Number.isNaN(kickoff)) return false
  return Math.abs(candidate - kickoff) <= MATCH_WINDOW_MS
}

// Polymarket models a 3-way question either as one multi-outcome market
// (outcomes: ["Arsenal", "Draw", "Chelsea"]) or as separate binary Yes/No
// markets, one per outcome (e.g. "Will Arsenal win?"). Both shapes are
// handled; anything else returns null.
function extractThreeWayFromSingleMarket(
  market: GammaMarket,
  homeToken: string,
  awayToken: string
): PolymarketOdds | null {
  const outcomes = parseMaybeJsonArray(market.outcomes).map((o) => o.toLowerCase())
  const prices = parseMaybeJsonArray(market.outcomePrices).map((p) => Number.parseFloat(p))
  if (outcomes.length !== 3 || prices.length !== 3) return null

  const homeIdx = outcomes.findIndex((o) => o.includes(homeToken))
  const awayIdx = outcomes.findIndex((o) => o.includes(awayToken))
  const drawIdx = outcomes.findIndex((o) => o.includes('draw') || o.includes('tie'))
  if (homeIdx === -1 || awayIdx === -1 || drawIdx === -1) return null
  if (prices.some((p) => Number.isNaN(p))) return null

  return {
    homePct: Math.round(prices[homeIdx] * 100),
    drawPct: Math.round(prices[drawIdx] * 100),
    awayPct: Math.round(prices[awayIdx] * 100),
    url: `https://polymarket.com/event/${market.slug ?? ''}`,
  }
}

function extractThreeWayFromBinaryMarkets(
  markets: GammaMarket[],
  homeToken: string,
  awayToken: string,
  eventSlug: string
): PolymarketOdds | null {
  let homePrice: number | null = null
  let awayPrice: number | null = null
  let drawPrice: number | null = null

  for (const market of markets) {
    const question = (market.question ?? '').toLowerCase()
    const outcomes = parseMaybeJsonArray(market.outcomes).map((o) => o.toLowerCase())
    const prices = parseMaybeJsonArray(market.outcomePrices).map((p) => Number.parseFloat(p))
    const yesIdx = outcomes.findIndex((o) => o === 'yes')
    if (yesIdx === -1 || Number.isNaN(prices[yesIdx])) continue
    const yesPrice = prices[yesIdx]

    if (question.includes(homeToken) && !question.includes('draw')) homePrice = yesPrice
    else if (question.includes(awayToken) && !question.includes('draw')) awayPrice = yesPrice
    else if (question.includes('draw') || question.includes('tie')) drawPrice = yesPrice
  }

  if (homePrice === null || awayPrice === null || drawPrice === null) return null

  return {
    homePct: Math.round(homePrice * 100),
    drawPct: Math.round(drawPrice * 100),
    awayPct: Math.round(awayPrice * 100),
    url: `https://polymarket.com/event/${eventSlug}`,
  }
}

export async function getPolymarketOdds(
  homeTeamName: string,
  awayTeamName: string,
  kickoffIso: string
): Promise<PolymarketOdds | null> {
  if (!polymarketConfigured()) return null
  if (!isFeaturedMatch(homeTeamName, awayTeamName)) return null

  const homeToken = keyToken(homeTeamName)
  const awayToken = keyToken(awayTeamName)
  if (!homeToken || !awayToken) return null

  try {
    const res = await fetch(`${GAMMA_BASE_URL}/events?active=true&closed=false&limit=200&order=startDate&ascending=true`, {
      next: { revalidate: 10 * 60 },
    })
    if (!res.ok) return null
    const events = (await res.json()) as GammaEvent[]
    if (!Array.isArray(events)) return null

    for (const event of events) {
      const title = (event.title ?? '').toLowerCase()
      if (!title.includes(homeToken) || !title.includes(awayToken)) continue
      if (!withinWindow(event.startDate ?? event.endDate, kickoffIso)) continue

      const markets = event.markets ?? []
      if (markets.length === 1) {
        const result = extractThreeWayFromSingleMarket(markets[0], homeToken, awayToken)
        if (result) return result
      } else if (markets.length > 1) {
        const result = extractThreeWayFromBinaryMarkets(markets, homeToken, awayToken, event.slug ?? '')
        if (result) return result
      }
    }
    return null
  } catch (err) {
    console.error(`Polymarket lookup failed for ${homeTeamName} vs ${awayTeamName}: ${String(err)}`)
    return null
  }
}
