import { describe, expect, it } from 'vitest'
import { computeLiveProgress } from '../liveProgress'

const score = (home: number | null, away: number | null, ht?: { home: number | null; away: number | null }) => ({
  score: { winner: null, fullTime: { home, away }, halfTime: ht },
})

describe('computeLiveProgress', () => {
  it('returns null when the live score is unknown', () => {
    expect(computeLiveProgress('match_winner', 'Arsenal', score(null, null), 'Arsenal', 'Chelsea')).toBeNull()
  })

  it('returns null for a template key it does not cover (season/player templates)', () => {
    expect(computeLiveProgress('league_winner', 'Yes', score(1, 0), 'Arsenal', 'Chelsea')).toBeNull()
  })

  describe('match_winner', () => {
    it('is on track when the picked team is currently leading', () => {
      const r = computeLiveProgress('match_winner', 'Arsenal', score(2, 1), 'Arsenal', 'Chelsea')
      expect(r?.status).toBe('on_track')
    })
    it('is off track when the other team is leading', () => {
      const r = computeLiveProgress('match_winner', 'Arsenal', score(0, 1), 'Arsenal', 'Chelsea')
      expect(r?.status).toBe('off_track')
    })
    it('is on track for a Draw pick when currently level', () => {
      const r = computeLiveProgress('match_winner', 'Draw', score(1, 1), 'Arsenal', 'Chelsea')
      expect(r?.status).toBe('on_track')
    })
    it('is even (not on/off track) for a team pick when currently level', () => {
      const r = computeLiveProgress('match_winner', 'Arsenal', score(1, 1), 'Arsenal', 'Chelsea')
      expect(r?.status).toBe('even')
    })
  })

  describe('over_2_5', () => {
    it('Yes is on track once total goals clear the threshold', () => {
      const r = computeLiveProgress('over_2_5', 'Yes', score(2, 1), 'Arsenal', 'Chelsea')
      expect(r?.status).toBe('on_track')
    })
    it('Yes is even (still needs goals) before the threshold clears, with the right count', () => {
      const r = computeLiveProgress('over_2_5', 'Yes', score(1, 0), 'Arsenal', 'Chelsea')
      expect(r?.status).toBe('even')
      expect(r?.detail).toContain('1 of 3')
    })
    it('No is off track once the threshold clears', () => {
      const r = computeLiveProgress('over_2_5', 'No', score(2, 1), 'Arsenal', 'Chelsea')
      expect(r?.status).toBe('off_track')
    })
    it('No is on track while still under the threshold', () => {
      const r = computeLiveProgress('over_2_5', 'No', score(1, 0), 'Arsenal', 'Chelsea')
      expect(r?.status).toBe('on_track')
    })
  })

  describe('btts', () => {
    it('Yes is on track once both teams have scored', () => {
      expect(computeLiveProgress('btts', 'Yes', score(1, 1), 'Arsenal', 'Chelsea')?.status).toBe('on_track')
    })
    it('Yes is even while only one or neither team has scored', () => {
      expect(computeLiveProgress('btts', 'Yes', score(1, 0), 'Arsenal', 'Chelsea')?.status).toBe('even')
      expect(computeLiveProgress('btts', 'Yes', score(0, 0), 'Arsenal', 'Chelsea')?.status).toBe('even')
    })
    it('No is off track once both teams have scored', () => {
      expect(computeLiveProgress('btts', 'No', score(1, 1), 'Arsenal', 'Chelsea')?.status).toBe('off_track')
    })
  })

  describe('clean_sheet_home / clean_sheet_away', () => {
    it('home clean sheet Yes is on track while away has not scored', () => {
      expect(computeLiveProgress('clean_sheet_home', 'Yes', score(1, 0), 'Arsenal', 'Chelsea')?.status).toBe('on_track')
    })
    it('home clean sheet Yes is off track once away scores', () => {
      expect(computeLiveProgress('clean_sheet_home', 'Yes', score(1, 1), 'Arsenal', 'Chelsea')?.status).toBe('off_track')
    })
    it('away clean sheet looks at goals conceded by the away team (home goals)', () => {
      expect(computeLiveProgress('clean_sheet_away', 'Yes', score(1, 0), 'Arsenal', 'Chelsea')?.status).toBe('off_track')
      expect(computeLiveProgress('clean_sheet_away', 'Yes', score(0, 1), 'Arsenal', 'Chelsea')?.status).toBe('on_track')
    })
  })

  describe('first_half_goal', () => {
    it('is even (undetermined) before half-time data exists', () => {
      const r = computeLiveProgress('first_half_goal', 'Yes', score(0, 0), 'Arsenal', 'Chelsea')
      expect(r?.status).toBe('even')
    })
    it('resolves Yes/No once half-time score is known', () => {
      const withGoal = score(2, 1, { home: 1, away: 0 })
      const noGoal = score(0, 0, { home: 0, away: 0 })
      expect(computeLiveProgress('first_half_goal', 'Yes', withGoal, 'Arsenal', 'Chelsea')?.status).toBe('on_track')
      expect(computeLiveProgress('first_half_goal', 'No', noGoal, 'Arsenal', 'Chelsea')?.status).toBe('on_track')
    })
  })
})
