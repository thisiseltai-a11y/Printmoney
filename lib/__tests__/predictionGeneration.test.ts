// Unit tests for resolveOne's player_milestone branch — the one template
// that reads our own sync-pipeline-built data (fd_player_stats) instead of
// a live football-data.org endpoint, so it's the one that needs a
// "statsVerified" gate before resolving either way. resolveOne is pure
// given its inputs, so it's tested directly rather than through a mocked
// Supabase round trip.
import { describe, expect, it } from 'vitest'
import { resolveOne, type SeasonPredictionRow } from '../predictionGeneration'

function playerMilestoneRow(threshold: number): SeasonPredictionRow {
  return {
    id: 1,
    template_key: 'player_milestone',
    competition_code: 'PL',
    season: 2026,
    related_team_id: null,
    related_player_id: 42,
    params: { metric: 'goals', threshold },
    options: [
      { id: 100, sort_order: 0 }, // Yes
      { id: 101, sort_order: 1 }, // No
    ],
  }
}

describe('resolveOne — player_milestone statsVerified gate', () => {
  it('stays pending when stats are unverified, even if the real total already clears the threshold', async () => {
    const outcome = await resolveOne(
      playerMilestoneRow(20),
      [],
      /* seasonComplete */ true,
      /* statsVerified */ false,
      async () => new Map([[42, 25]])
    )
    expect(outcome.kind).toBe('pending')
  })

  it('stays pending when stats are unverified and the season is still ongoing', async () => {
    const outcome = await resolveOne(playerMilestoneRow(20), [], false, false, async () => new Map([[42, 5]]))
    expect(outcome.kind).toBe('pending')
  })

  it('resolves Yes once verified and the threshold is already met, before the season ends', async () => {
    const outcome = await resolveOne(playerMilestoneRow(20), [], false, true, async () => new Map([[42, 20]]))
    expect(outcome).toEqual({ kind: 'resolved', winningIndex: 0 })
  })

  it('resolves No once verified, the season is complete, and the threshold was never met', async () => {
    const outcome = await resolveOne(playerMilestoneRow(20), [], true, true, async () => new Map([[42, 12]]))
    expect(outcome).toEqual({ kind: 'resolved', winningIndex: 1 })
  })

  it('stays pending once verified but the season is still ongoing and the threshold is not yet met', async () => {
    const outcome = await resolveOne(playerMilestoneRow(20), [], false, true, async () => new Map([[42, 12]]))
    expect(outcome.kind).toBe('pending')
  })
})
