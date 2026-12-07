import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, isBefore, startOfWeek, toISODate } from './date'

describe('date utils', () => {
  it('formats ISO date', () => {
    expect(toISODate(new Date(2026, 2, 5))).toBe('2026-03-05')
  })

  it('adds days', () => {
    expect(addDays('2026-03-05', 2)).toBe('2026-03-07')
    expect(addDays('2026-03-05', -1)).toBe('2026-03-04')
  })

  it('calculates day difference', () => {
    expect(daysBetween('2026-03-01', '2026-03-05')).toBe(4)
  })

  it('compares dates', () => {
    expect(isBefore('2026-03-01', '2026-03-02')).toBe(true)
    expect(isBefore('2026-03-02', '2026-03-01')).toBe(false)
  })

  it('computes start of week (monday)', () => {
    const d = new Date(2026, 2, 5) // Thu Mar 5 2026
    expect(toISODate(startOfWeek(d, 1))).toBe('2026-03-02')
  })
})
