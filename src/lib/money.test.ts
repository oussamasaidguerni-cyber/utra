import { describe, expect, it } from 'vitest'
import {
  budgetLimitMinor,
  formatMinor,
  formatMinorCompact,
  legacyToMinor,
  minorToInput,
  parseAmountToMinor,
  sumMinor,
  transactionMinor,
} from './money'

describe('money helpers', () => {
  it('parses decimals into exact integer minor units', () => {
    expect(parseAmountToMinor('19.99')).toBe(1999)
    expect(parseAmountToMinor('0.1')).toBe(10)
    expect(parseAmountToMinor('1,234.56')).toBe(123456)
    expect(parseAmountToMinor('7')).toBe(700)
    expect(parseAmountToMinor('-5.25')).toBe(-525)
    expect(parseAmountToMinor('0.5')).toBe(50)
  })

  it('rejects malformed or over-precise input', () => {
    expect(parseAmountToMinor('')).toBeNull()
    expect(parseAmountToMinor('abc')).toBeNull()
    expect(parseAmountToMinor('10.999')).toBeNull()
    expect(parseAmountToMinor('1.2.3')).toBeNull()
  })

  it('avoids floating point drift', () => {
    expect(parseAmountToMinor('0.1')! + parseAmountToMinor('0.2')!).toBe(30)
  })

  it('formats minor units back to editable and display strings', () => {
    expect(minorToInput(1999)).toBe('19.99')
    expect(minorToInput(5)).toBe('0.05')
    expect(minorToInput(-525)).toBe('-5.25')
    expect(formatMinor(1999, 'USD')).toBe('USD 19.99')
    expect(formatMinor(-525, 'EUR')).toBe('-EUR 5.25')
    expect(formatMinorCompact(150_000_000, 'USD')).toBe('USD 1.5M')
  })

  it('converts legacy decimal records for backward compatibility', () => {
    expect(legacyToMinor(19.99)).toBe(1999)
    expect(transactionMinor({ amount: 12.34 })).toBe(1234)
    expect(transactionMinor({ amount: 12.34, amountMinor: 1234 })).toBe(1234)
    expect(budgetLimitMinor({ limit: 500.5 })).toBe(50050)
    expect(budgetLimitMinor({ limit: 500.5, limitMinor: 50050 })).toBe(50050)
    expect(sumMinor([10, 20, 30])).toBe(60)
  })
})
