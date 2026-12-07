import { describe, expect, it } from 'vitest'
import { calculateConsistency, calculateHistoricalConsistency, calculateStreak, getHabitDayStatus, getScheduleForDate, isHabitScheduledOn } from './habits'
import type { Habit, HabitEntry } from '@/types'

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'h1',
    workspaceId: 'w1',
    spaceId: 's1',
    name: 'Read',
    type: 'binary',
    target: 1,
    schedule: { kind: 'daily' },
    archived: false,
    createdAt: '2026-03-01T00:00:00.000Z',
    updatedAt: '2026-03-01T00:00:00.000Z',
    ...overrides,
  }
}

function entry(date: string, value = 1): HabitEntry {
  return {
    id: `e-${date}`,
    habitId: 'h1',
    date,
    value,
    createdAt: `${date}T12:00:00.000Z`,
    updatedAt: `${date}T12:00:00.000Z`,
  }
}

describe('habit scheduling', () => {
  it('daily is scheduled every day', () => {
    const h = makeHabit({ schedule: { kind: 'daily' } })
    expect(isHabitScheduledOn(h, '2026-03-05')).toBe(true) // Thu
    expect(isHabitScheduledOn(h, '2026-03-08')).toBe(true) // Sun
  })

  it('weekly/custom respects selected days', () => {
    const h = makeHabit({ schedule: { kind: 'weekly', days: [1, 3, 5] } }) // Mon Wed Fri
    expect(isHabitScheduledOn(h, '2026-03-02')).toBe(true) // Mon
    expect(isHabitScheduledOn(h, '2026-03-03')).toBe(false) // Tue
    expect(isHabitScheduledOn(h, '2026-03-04')).toBe(true) // Wed
  })
})

describe('streak calculation', () => {
  it('counts consecutive completed scheduled days', () => {
    const h = makeHabit()
    const entries = [entry('2026-03-03'), entry('2026-03-04'), entry('2026-03-05')]
    expect(calculateStreak(h, entries, '2026-03-05')).toBe(3)
  })

  it('breaks on missing scheduled day', () => {
    const h = makeHabit()
    const entries = [entry('2026-03-03'), entry('2026-03-05')]
    expect(calculateStreak(h, entries, '2026-03-05')).toBe(1)
  })

  it('ignores non-scheduled days', () => {
    const h = makeHabit({ schedule: { kind: 'weekly', days: [1, 3, 5] } }) // Mon Wed Fri
    const entries = [entry('2026-03-02'), entry('2026-03-04'), entry('2026-03-06')] // Mon Wed Fri
    expect(calculateStreak(h, entries, '2026-03-06')).toBe(3)
  })

  it('does not count today when not completed but keeps previous streak', () => {
    const h = makeHabit()
    const entries = [entry('2026-03-03'), entry('2026-03-04')]
    expect(calculateStreak(h, entries, '2026-03-05')).toBe(2)
  })
})

describe('consistency calculation', () => {
  it('calculates rate over scheduled days only', () => {
    const h = makeHabit({ schedule: { kind: 'weekly', days: [1, 2, 3, 4, 5] } }) // weekdays
    // window 2026-03-02 (Mon) to 2026-03-08 (Sun) = 5 scheduled days
    const entries = [entry('2026-03-02'), entry('2026-03-03'), entry('2026-03-04')]
    const result = calculateConsistency(h, entries, 7, '2026-03-08')
    expect(result.scheduled).toBe(5)
    expect(result.completed).toBe(3)
    expect(result.rate).toBe(60)
  })

  it('returns 0 when no scheduled days', () => {
    const h = makeHabit({ schedule: { kind: 'custom', days: [] } })
    const result = calculateConsistency(h, [], 7, '2026-03-08')
    expect(result.rate).toBe(0)
  })
})

describe('schedule versioning / historical integrity', () => {
  it('uses the schedule version that applied on each date', () => {
    const h = makeHabit({
      schedule: { kind: 'weekly', days: [1] }, // current: Mondays only
      scheduleVersions: [
        { schedule: { kind: 'daily' }, effectiveDate: '2026-03-01' },
        { schedule: { kind: 'weekly', days: [1] }, effectiveDate: '2026-03-06' }, // changed to Mondays only
      ],
    })

    // Before change (daily): Wed was scheduled
    expect(getScheduleForDate(h, '2026-03-04').kind).toBe('daily')
    expect(isHabitScheduledOn(h, '2026-03-04')).toBe(true)

    // After change: Wed not scheduled, Mon scheduled
    expect(getScheduleForDate(h, '2026-03-09').kind).toBe('weekly')
    expect(isHabitScheduledOn(h, '2026-03-11')).toBe(false) // Wed
    expect(isHabitScheduledOn(h, '2026-03-09')).toBe(true) // Mon
  })

  it('does not rewrite historical consistency when schedule changes', () => {
    const h = makeHabit({
      createdAt: '2026-03-01T00:00:00.000Z',
      schedule: { kind: 'weekly', days: [1] }, // current: Mondays only
      scheduleVersions: [
        { schedule: { kind: 'daily' }, effectiveDate: '2026-03-01' },
        { schedule: { kind: 'weekly', days: [1] }, effectiveDate: '2026-03-06' },
      ],
    })
    // Historical window: Mar 1-5 (all daily scheduled) - 5 days, 3 completed
    const entries = [entry('2026-03-01'), entry('2026-03-02'), entry('2026-03-03')]
    const historical = calculateHistoricalConsistency(h, entries, '2026-03-01', '2026-03-05')
    expect(historical.scheduled).toBe(5)
    expect(historical.completed).toBe(3)
    expect(historical.rate).toBe(60)

    // After-change window: Mar 6-12 (only Monday Mar 9 scheduled)
    const after = calculateHistoricalConsistency(h, entries, '2026-03-06', '2026-03-12')
    expect(after.scheduled).toBe(1) // only Monday
  })

  it('day status distinguishes completed/missed/unscheduled', () => {
    const h = makeHabit({ schedule: { kind: 'weekly', days: [1, 3, 5] }, createdAt: '2026-03-01T00:00:00.000Z' })
    const entries = [entry('2026-03-02')] // Mon completed
    expect(getHabitDayStatus(h, entries, '2026-03-02', '2026-03-06')).toBe('completed') // Mon done
    expect(getHabitDayStatus(h, entries, '2026-03-04', '2026-03-06')).toBe('missed') // Wed scheduled, not done
    expect(getHabitDayStatus(h, entries, '2026-03-03', '2026-03-06')).toBe('unscheduled') // Tue not scheduled
  })
})
