// Centralized "is this data type good enough to show" switchboard — the
// single place UI components and prediction generation check before
// surfacing anything beyond the essentials (fixtures, live score/status/
// minute, half/full-time, goalscorers+timestamps, standings, crests,
// competition info, form/recent results, historical goal tallies).
//
// Why this exists now: investigating a reported card-color display bug
// (a player shown with a yellow card the user says was actually a red)
// we found we can't currently verify, from this environment, whether
// football-data.org's own card-type values are being categorized
// correctly end to end — no live network access to the provider, no real
// API key here, and no confirmed copy of football-data.org's own
// documented `booking.card` enum to check our YELLOW_CARD/RED_CARD/
// YELLOW_RED_CARD assumption against. Rather than keep debugging detailed
// match events that aren't core to the product (BackYourTake is a
// prediction/discussion/competition platform, not a stats platform —
// see the goal: "Think you know ball? Prove it."), the call is to hide
// anything built on that disputed data until it's independently verified,
// and spend development effort on Predict/Discuss/Compete instead.
//
// Flipping a flag back to `true` is the entire restoration path — no
// other code changes should be needed. Nothing downstream of these flags
// was deleted; the aggregation that computes yellow_cards/red_cards
// (lib/footballDataSync.ts, lib/playerStats.ts) keeps running untouched,
// it's just not rendered anywhere right now.

// Gates the match-timeline card events (components/football/MatchTimeline
// + LiveMatchView) AND the season-aggregate yellow/red card counts shown
// on /players, /compare and /teams/[id] — both are built from the same
// per-match booking data, so both come back together once this is
// verified against a real football-data.org response and confirmed
// correct.
export const SHOW_CARD_EVENTS = false

// Gates substitution events in the match timeline. These were never
// implicated in the reported bug (no comparable categorization ambiguity
// exists for "player in" / "player out"), but substitutions are explicitly
// named as a feature to temporarily hide while BackYourTake narrows its
// live match page down to goals + predictions + community, so this is off
// for product-scope reasons rather than a data-reliability concern.
export const SHOW_SUBSTITUTION_EVENTS = false
