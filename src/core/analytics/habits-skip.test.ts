import { describe, expect, it } from 'vitest'
import {
  calculateConsistency,
  calculateStreak,
  getHabitDayStatus,
  isHabitCompletedOn,
  isHabitScheduledOn,
} from './habits'
import type { Habit, HabitEntry } from '@/types'

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'habit-1',
    workspaceId: 'ws-1',
    spaceId: 'space-1',
    name: 'Read',
    type: 'binary',
    target: 1,
    schedule: { kind: 'daily' },
    archived: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function entry(date: string, value: number): HabitEntry {
  return {
    id: `entry-${date}`,
    habitId: 'habit-1',
    date,
    value,
    createdAt: `${date}T08:00:00.000Z`,
    updatedAt: `${date}T08:00:00.000Z`,
  }
}

describe('habit schedule and skip semantics', () => {
  it('respects weekly schedules', () => {
    const habit = makeHabit({ schedule: { kind: 'weekly', days: [1] } })
    expect(isHabitScheduledOn(habit, '2026-03-02')).toBe(true) // Monday
    expect(isHabitScheduledOn(habit, '2026-03-03')).toBe(false) // Tuesday
  })

  it('marks an explicit -1 entry as skipped, not completed', () => {
    const habit = makeHabit()
    const entries = [entry('2026-03-02', -1)]
    expect(getHabitDayStatus(habit, entries, '2026-03-02', '2026-03-02')).toBe('skipped')
    expect(isHabitCompletedOn(habit, entries, '2026-03-02')).toBe(false)
  })

  it('excludes skipped days from consistency denominators', () => {
    const habit = makeHabit()
    const entries = [
      entry('2026-03-01', 1),
      entry('2026-03-02', 1),
      entry('2026-03-03', -1), // skipped
      entry('2026-03-04', 1),
    ]
    const result = calculateConsistency(habit, entries, 4, '2026-03-04')
    expect(result.scheduled).toBe(4)
    expect(result.skipped).toBe(1)
    expect(result.completed).toBe(3)
    expect(result.rate).toBe(100)
  })

  it('lets a skip neither break nor extend a streak', () => {
    const habit = makeHabit()
    const entries = [
      entry('2026-03-01', 1),
      entry('2026-03-02', 1),
      entry('2026-03-03', -1), // skipped
      entry('2026-03-04', 1),
    ]
    expect(calculateStreak(habit, entries, '2026-03-04')).toBe(3)
  })

  it('breaks a streak on a missed scheduled day', () => {
    const habit = makeHabit()
    const entries = [
      entry('2026-03-01', 1),
      entry('2026-03-02', 1),
      // 2026-03-03 missed
      entry('2026-03-04', 1),
    ]
    expect(calculateStreak(habit, entries, '2026-03-04')).toBe(1)
  })
})
