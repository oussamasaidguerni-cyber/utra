/**
 * Precise money helpers. All storage and arithmetic happens in integer minor units
 * (e.g. cents). Legacy records that only have a decimal `amount` are converted once
 * with `legacyToMinor`.
 */

export function legacyToMinor(amount: number): number {
  return Math.round(amount * 100)
}

/** Parse a user-entered decimal string into integer minor units without float arithmetic. */
export function parseAmountToMinor(input: string): number | null {
  const value = input.trim().replace(/,/g, '')
  if (!value) return null
  const match = /^(-)?(\d+)(?:\.(\d{0,2}))?$/.exec(value)
  if (!match) return null
  const sign = match[1] ? -1 : 1
  const whole = Number(match[2])
  const fraction = (match[3] ?? '').padEnd(2, '0').slice(0, 2)
  const minor = whole * 100 + Number(fraction || 0)
  return sign * minor
}

export function minorToInput(minor: number): string {
  const sign = minor < 0 ? '-' : ''
  const abs = Math.abs(minor)
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}

export function formatMinor(minor: number, currency: string): string {
  const sign = minor < 0 ? '-' : ''
  const abs = Math.abs(minor)
  const whole = Math.floor(abs / 100).toLocaleString()
  const fraction = String(abs % 100).padStart(2, '0')
  return `${sign}${currency} ${whole}.${fraction}`
}

export function formatMinorCompact(minor: number, currency: string): string {
  const abs = Math.abs(minor)
  if (abs >= 100_000_000) return `${minor < 0 ? '-' : ''}${currency} ${(abs / 100_000_000).toFixed(1)}M`
  if (abs >= 1_000_000) return `${minor < 0 ? '-' : ''}${currency} ${(abs / 1_000_000).toFixed(1)}k`
  return formatMinor(minor, currency)
}

export function transactionMinor(tx: { amountMinor?: number; amount: number }): number {
  return tx.amountMinor ?? legacyToMinor(tx.amount)
}

export function budgetLimitMinor(budget: { limitMinor?: number; limit: number }): number {
  return budget.limitMinor ?? legacyToMinor(budget.limit)
}

export function sumMinor(values: number[]): number {
  return values.reduce((total, value) => total + value, 0)
}
