// Pure, deterministic "is this match prediction currently on track" signal
// for the live match page — never a probability, never AI-derived, just
// arithmetic on the real live score vs. what the user picked. Only covers
// the match-tied templates in lib/predictions.ts's MATCH_TEMPLATES; season
// and player templates aren't shown on a single match page, so they're not
// handled here. Returns null when there's nothing live to compare yet
// (score unknown) or the template key isn't one of the eight below — the
// caller should simply not render anything in that case, never fall back to
// a guess.
//
// `match.score.fullTime` is treated as the live running score, matching how
// MatchScoreboard already displays it during IN_PLAY — football-data.org
// updates this field in place as the match progresses and only the label
// "fullTime" distinguishes it from the pre-match null state, not its
// meaning while live.
import type { Match } from './footballData'

export type LiveProgressStatus = 'on_track' | 'off_track' | 'even'

export interface LiveProgress {
  status: LiveProgressStatus
  detail: string
}

// Shared display tokens for anywhere a LiveProgress is rendered
// (PredictionCard's inline strip, LivePredictionTracker's compact list) —
// one place to keep them in sync, matching the existing good/critical/muted
// palette used elsewhere (e.g. PredictionCard's own StatusPill).
export const LIVE_PROGRESS_STYLES: Record<LiveProgressStatus, string> = {
  on_track: 'bg-good/10 text-good',
  off_track: 'bg-critical/10 text-critical',
  even: 'bg-raised text-muted',
}

export const LIVE_PROGRESS_LABELS: Record<LiveProgressStatus, string> = {
  on_track: 'On track',
  off_track: 'Off track',
  even: 'Too close to call',
}

const OVER_THRESHOLDS: Record<string, number> = {
  over_1_5: 1.5,
  over_2_5: 2.5,
  over_3_5: 3.5,
}

export function computeLiveProgress(
  templateKey: string | null,
  pickedLabel: string,
  match: Pick<Match, 'score'>,
  homeLabel: string,
  awayLabel: string
): LiveProgress | null {
  const home = match.score.fullTime.home
  const away = match.score.fullTime.away
  if (home === null || away === null) return null
  const total = home + away

  if (templateKey === 'match_winner') {
    if (home === away) {
      return pickedLabel === 'Draw'
        ? { status: 'on_track', detail: `Currently level ${home}\u2013${away}.` }
        : { status: 'even', detail: `Currently level ${home}\u2013${away}.` }
    }
    const leader = home > away ? homeLabel : awayLabel
    const leaderScore = Math.max(home, away)
    const trailerScore = Math.min(home, away)
    return pickedLabel === leader
      ? { status: 'on_track', detail: `${leader} currently leading ${leaderScore}\u2013${trailerScore}.` }
      : { status: 'off_track', detail: `${leader} currently leading ${leaderScore}\u2013${trailerScore}.` }
  }

  const threshold = OVER_THRESHOLDS[templateKey ?? '']
  if (threshold !== undefined) {
    const goalsRequired = Math.floor(threshold) + 1
    const cleared = total > threshold
    const goalWord = (n: number) => `${n} goal${n === 1 ? '' : 's'}`
    if (pickedLabel === 'Yes') {
      return cleared
        ? { status: 'on_track', detail: `${goalWord(total)} so far — already over ${threshold}.` }
        : { status: 'even', detail: `${total} of ${goalsRequired} goals needed.` }
    }
    return cleared
      ? { status: 'off_track', detail: `${goalWord(total)} so far — already over ${threshold}.` }
      : { status: 'on_track', detail: `${goalWord(total)} so far, needs to stay under ${threshold}.` }
  }

  if (templateKey === 'btts') {
    const bothScored = home > 0 && away > 0
    const noneScored = home === 0 && away === 0
    const descriptor = bothScored ? 'Both teams have scored.' : noneScored ? 'Neither team has scored yet.' : 'One team has scored.'
    if (pickedLabel === 'Yes') return bothScored ? { status: 'on_track', detail: descriptor } : { status: 'even', detail: descriptor }
    return bothScored ? { status: 'off_track', detail: descriptor } : { status: 'on_track', detail: descriptor }
  }

  if (templateKey === 'clean_sheet_home' || templateKey === 'clean_sheet_away') {
    const concededAgainst = templateKey === 'clean_sheet_home' ? away : home
    const stillClean = concededAgainst === 0
    const descriptor = stillClean ? 'Clean sheet so far.' : 'Already conceded.'
    if (pickedLabel === 'Yes') return { status: stillClean ? 'on_track' : 'off_track', detail: descriptor }
    return { status: stillClean ? 'off_track' : 'on_track', detail: descriptor }
  }

  if (templateKey === 'first_half_goal') {
    const ht = match.score.halfTime
    if (!ht || ht.home === null || ht.away === null) {
      return { status: 'even', detail: 'Still to be decided in the first half.' }
    }
    const hadGoal = ht.home + ht.away > 0
    const descriptor = hadGoal ? 'There was a first-half goal.' : 'No first-half goal.'
    if (pickedLabel === 'Yes') return { status: hadGoal ? 'on_track' : 'off_track', detail: descriptor }
    return { status: hadGoal ? 'off_track' : 'on_track', detail: descriptor }
  }

  return null
}
