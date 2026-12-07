import type { Habit, HabitEntry, HabitSchedule, ISODate } from '@/types'
import { addDays, parseISODate } from '@/lib/date'

export function getScheduleForDate(habit: Habit, date: ISODate): HabitSchedule {
  const versions = habit.scheduleVersions && habit.scheduleVersions.length > 0
    ? [...habit.scheduleVersions].sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate))
    : null
  if (!versions) return habit.schedule
  // find last version whose effectiveDate <= date
  let chosen = versions[0].schedule
  for (const v of versions) {
    if (v.effectiveDate <= date) chosen = v.schedule
    else break
  }
  return chosen
}

export function isHabitScheduledOn(habit: Habit, date: ISODate): boolean {
  const schedule = getScheduleForDate(habit, date)
  const day = parseISODate(date).getDay() // 0 Sun ... 6 Sat
  if (schedule.kind === 'daily') return true
  if (schedule.kind === 'weekly' || schedule.kind === 'custom') {
    const days = schedule.days ?? []
    return days.includes(day)
  }
  return true
}

export function isHabitSkippedOn(entries: HabitEntry[], date: ISODate): boolean {
  const entry = entries.find((e) => e.date === date)
  return entry?.value === -1
}

export function isHabitCompletedOn(habit: Habit, entries: HabitEntry[], date: ISODate): boolean {
  const entry = entries.find((e) => e.date === date)
  if (!entry) return false
  const target = habit.target ?? 1
  return entry.value >= target
}

export function getScheduledDatesInRange(habit: Habit, start: ISODate, end: ISODate): ISODate[] {
  const result: ISODate[] = []
  let cur = start
  let guard = 0
  while (cur <= end && guard < 5000) {
    if (isHabitScheduledOn(habit, cur)) result.push(cur)
    cur = addDays(cur, 1)
    guard++
  }
  return result
}

export type HabitDayStatus = 'completed' | 'missed' | 'unscheduled' | 'skipped'

/**
 * Determine status for a day. "missed" means scheduled but no completion recorded (past/today).
 * "skipped" is not auto-assigned; it can only be represented by an explicit entry value of -1 if used in future.
 * For now we treat missing scheduled past days as "missed" in UI, but do NOT write a failed record.
 */
export function getHabitDayStatus(habit: Habit, entries: HabitEntry[], date: ISODate, today: ISODate): HabitDayStatus {
  const scheduled = isHabitScheduledOn(habit, date)
  const entry = entries.find((e) => e.date === date)
  if (entry && entry.value === -1) return 'skipped' // explicit skip marker (reserved)
  if (isHabitCompletedOn(habit, entries, date)) return 'completed'
  if (!scheduled) return 'unscheduled'
  if (date > today) return 'unscheduled' // future scheduled day not yet due; show as not due
  return 'missed'
}

/**
 * Streak: number of consecutive scheduled days completed, ending at the most recent
 * scheduled day that is today or earlier. A scheduled day with no entry breaks the streak.
 * Non-scheduled days are ignored. Missing entries are treated as not-completed (for streak),
 * but no "failed" record is created.
 */
export function calculateStreak(habit: Habit, entries: HabitEntry[], today: ISODate): number {
  // find last scheduled day <= today
  let cursor = today
  let guard = 0
  while (guard < 3660 && !isHabitScheduledOn(habit, cursor)) {
    cursor = addDays(cursor, -1)
    guard++
  }
  // if today is scheduled but not completed, allow streak to count from previous scheduled day
  if (isHabitScheduledOn(habit, today) && !isHabitCompletedOn(habit, entries, today)) {
    cursor = addDays(today, -1)
    guard = 0
    while (guard < 3660 && !isHabitScheduledOn(habit, cursor)) {
      cursor = addDays(cursor, -1)
      guard++
    }
  }

  let streak = 0
  guard = 0
  while (guard < 3660) {
    if (cursor < habit.createdAt.slice(0, 10)) break
    if (!isHabitScheduledOn(habit, cursor)) {
      cursor = addDays(cursor, -1)
      guard++
      continue
    }
    if (isHabitSkippedOn(entries, cursor)) {
      // An explicit skip neither breaks nor extends the streak.
      cursor = addDays(cursor, -1)
      guard++
      continue
    }
    if (isHabitCompletedOn(habit, entries, cursor)) {
      streak++
      cursor = addDays(cursor, -1)
      guard++
    } else {
      break
    }
  }
  return streak
}

export interface HabitConsistency {
  completed: number
  scheduled: number
  skipped: number
  rate: number
}

function consistencyFor(habit: Habit, entries: HabitEntry[], scheduledDates: ISODate[]): HabitConsistency {
  const skipped = scheduledDates.filter((d) => isHabitSkippedOn(entries, d)).length
  const completed = scheduledDates.filter((d) => isHabitCompletedOn(habit, entries, d)).length
  const due = scheduledDates.length - skipped
  const rate = due === 0 ? 0 : Math.round((completed / due) * 100)
  return { completed, scheduled: scheduledDates.length, skipped, rate }
}

export function calculateConsistency(habit: Habit, entries: HabitEntry[], windowDays: number, today: ISODate): HabitConsistency {
  const start = addDays(today, -(windowDays - 1))
  return consistencyFor(habit, entries, getScheduledDatesInRange(habit, start, today))
}

export function calculateHistoricalConsistency(habit: Habit, entries: HabitEntry[], start: ISODate, end: ISODate): HabitConsistency {
  return consistencyFor(habit, entries, getScheduledDatesInRange(habit, start, end))
}
