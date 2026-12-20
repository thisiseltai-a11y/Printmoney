import { describe, expect, it } from 'vitest'
import { resolveRange, bucketWeekly, bucketMonthly, type DailyPoint } from '../adminAnalytics'

describe('resolveRange', () => {
  it('defaults to a 30-day window for an unrecognized key', () => {
    const { from, to } = resolveRange(undefined)
    const days = (to.getTime() - from.getTime()) / 86_400_000
    expect(days).toBeCloseTo(30, 0)
  })

  it('7d spans exactly 7 days', () => {
    const { from, to } = resolveRange('7d')
    expect((to.getTime() - from.getTime()) / 86_400_000).toBeCloseTo(7, 0)
  })

  it('today starts at UTC midnight', () => {
    const { from } = resolveRange('today')
    expect(from.getUTCHours()).toBe(0)
    expect(from.getUTCMinutes()).toBe(0)
  })

  it('yesterday spans the full prior UTC day', () => {
    const { from, to } = resolveRange('yesterday')
    expect(from.getUTCHours()).toBe(0)
    expect(from.getUTCMinutes()).toBe(0)
    expect((to.getTime() - from.getTime()) / 86_400_000).toBeCloseTo(1, 5)
    const todayStart = new Date()
    todayStart.setUTCHours(0, 0, 0, 0)
    expect(to.getTime()).toBe(todayStart.getTime())
  })

  it('all spans from the epoch', () => {
    const { from } = resolveRange('all')
    expect(from.getTime()).toBe(0)
  })

  it('custom uses the given from/to when both are valid', () => {
    const { from, to } = resolveRange('custom', '2026-01-01', '2026-01-10')
    expect(from.toISOString().slice(0, 10)).toBe('2026-01-01')
    expect(to.toISOString().slice(0, 10)).toBe('2026-01-10')
  })

  it('custom falls back to a 30-day window when from is missing or invalid', () => {
    const { from, to } = resolveRange('custom', undefined, '2026-01-10')
    const days = (to.getTime() - from.getTime()) / 86_400_000
    expect(days).toBeCloseTo(30, 0)
  })
})

describe('bucketWeekly / bucketMonthly', () => {
  const daily: DailyPoint[] = [
    { day: '2026-01-05', visitors: 10, pageviews: 20 }, // Monday, week of Jan 4 (Sun)
    { day: '2026-01-06', visitors: 5, pageviews: 8 }, // Tuesday, same week
    { day: '2026-01-12', visitors: 7, pageviews: 9 }, // following week
    { day: '2026-02-01', visitors: 3, pageviews: 4 }, // following month
  ]

  it('sums visitors/pageviews within the same calendar week', () => {
    const weekly = bucketWeekly(daily)
    const weekOfJan4 = weekly.find((w) => w.day === '2026-01-04')
    expect(weekOfJan4).toBeDefined()
    expect(weekOfJan4?.visitors).toBe(15)
    expect(weekOfJan4?.pageviews).toBe(28)
  })

  it('keeps separate weeks separate', () => {
    const weekly = bucketWeekly(daily)
    expect(weekly.length).toBe(3)
  })

  it('sums visitors/pageviews within the same calendar month', () => {
    const monthly = bucketMonthly(daily)
    const jan = monthly.find((m) => m.day === '2026-01')
    const feb = monthly.find((m) => m.day === '2026-02')
    expect(jan?.visitors).toBe(22)
    expect(jan?.pageviews).toBe(37)
    expect(feb?.visitors).toBe(3)
  })
})
