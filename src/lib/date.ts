import type { ISODate, ISODateTime } from '@/types'

export function nowISO(): ISODateTime {
  return new Date().toISOString()
}

export function todayISO(): ISODate {
  return toISODate(new Date())
}

export function toISODate(d: Date): ISODate {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseISODate(date: ISODate): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function formatDateLong(date: ISODate): string {
  const d = parseISODate(date)
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
}

export function formatDateShort(date: ISODate): string {
  const d = parseISODate(date)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function formatDateMedium(date: ISODate): string {
  const d = parseISODate(date)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function startOfWeek(date: Date, weekStartsOn: 0 | 1 = 1): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  const day = d.getDay()
  const diff = (day < weekStartsOn ? 7 : 0) + day - weekStartsOn
  d.setDate(d.getDate() - diff)
  return d
}

export function endOfWeek(date: Date, weekStartsOn: 0 | 1 = 1): Date {
  const s = startOfWeek(date, weekStartsOn)
  s.setDate(s.getDate() + 6)
  return s
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = parseISODate(date)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

export function isSameDay(a: ISODate, b: ISODate): boolean {
  return a === b
}

export function isBefore(a: ISODate, b: ISODate): boolean {
  return a < b
}

export function isAfter(a: ISODate, b: ISODate): boolean {
  return a > b
}

export function daysBetween(a: ISODate, b: ISODate): number {
  const da = parseISODate(a)
  const db = parseISODate(b)
  const ms = db.getTime() - da.getTime()
  return Math.round(ms / 86400000)
}

export function relativeDayLabel(date: ISODate): string {
  const today = todayISO()
  const diff = daysBetween(today, date)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  if (diff > 1 && diff < 7) return `In ${diff} days`
  if (diff < -1 && diff > -7) return `${Math.abs(diff)} days ago`
  return formatDateMedium(date)
}
