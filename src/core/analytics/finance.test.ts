import { describe, expect, it } from 'vitest'
import {
  accountBalances,
  budgetRange,
  budgetUsage,
  categoryBreakdown,
  dailyExpenseSeries,
  monthlySeries,
  summarize,
} from './finance'
import type { Account, Budget, Category, FinancialTransaction } from '@/types'

function tx(overrides: Partial<FinancialTransaction>): FinancialTransaction {
  return {
    id: `tx-${Math.random().toString(36).slice(2)}`,
    workspaceId: 'ws-1',
    spaceId: 'space-1',
    type: 'expense',
    amount: 0,
    amountMinor: 0,
    currency: 'USD',
    date: '2026-03-01',
    createdAt: '2026-03-01T00:00:00.000Z',
    updatedAt: '2026-03-01T00:00:00.000Z',
    ...overrides,
  }
}

function account(overrides: Partial<Account>): Account {
  return {
    id: `acc-${Math.random().toString(36).slice(2)}`,
    workspaceId: 'ws-1',
    spaceId: 'space-1',
    name: 'Account',
    type: 'bank',
    currency: 'USD',
    openingBalanceMinor: 0,
    archived: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

describe('finance analytics', () => {
  it('summarizes income, expenses, and net exactly', () => {
    const result = summarize([
      tx({ type: 'income', amountMinor: 100_00 }),
      tx({ type: 'expense', amountMinor: 25_50 }),
      tx({ type: 'expense', amountMinor: 4_50 }),
    ])
    expect(result).toEqual({ incomeMinor: 10000, expenseMinor: 3000, netMinor: 7000 })
  })

  it('builds a six-month series ending at the reference month', () => {
    const series = monthlySeries(
      [
        tx({ type: 'income', amountMinor: 5000, date: '2026-03-10' }),
        tx({ type: 'expense', amountMinor: 2000, date: '2026-03-11' }),
        tx({ type: 'expense', amountMinor: 999, date: '2026-02-01' }),
      ],
      6,
      new Date(2026, 2, 1),
    )
    expect(series).toHaveLength(6)
    expect(series.map((entry) => entry.key)).toEqual([
      '2025-10',
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
      '2026-03',
    ])
    expect(series[5]).toMatchObject({ incomeMinor: 5000, expenseMinor: 2000, netMinor: 3000 })
  })

  it('breaks expenses down by category for one currency only', () => {
    const categories: Category[] = [
      {
        id: 'food',
        workspaceId: 'ws-1',
        spaceId: 'space-1',
        kind: 'finance',
        name: 'Food',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ]
    const breakdown = categoryBreakdown(
      [
        tx({ type: 'expense', amountMinor: 3000, categoryId: 'food', currency: 'USD' }),
        tx({ type: 'expense', amountMinor: 1000, currency: 'USD' }),
        tx({ type: 'expense', amountMinor: 5000, categoryId: 'food', currency: 'EUR' }),
        tx({ type: 'income', amountMinor: 9000, categoryId: 'food', currency: 'USD' }),
      ],
      categories,
      'expense',
      'USD',
    )
    expect(breakdown).toHaveLength(2)
    expect(breakdown[0]).toMatchObject({ id: 'food', label: 'Food', minor: 3000, pct: 75 })
    expect(breakdown[1]).toMatchObject({ id: '__none__', label: 'Uncategorized', minor: 1000, pct: 25 })
  })

  it('derives account balances from opening balance and linked transactions', () => {
    const checking = account({ id: 'checking', openingBalanceMinor: 100_00 })
    const cash = account({ id: 'cash', openingBalanceMinor: 20_00 })
    const balances = accountBalances(
      [checking, cash],
      [
        tx({ accountId: 'checking', type: 'income', amountMinor: 50_00 }),
        tx({ accountId: 'checking', type: 'expense', amountMinor: 25_00 }),
        tx({ accountId: 'cash', type: 'expense', amountMinor: 5_00 }),
        tx({ accountId: 'other', type: 'expense', amountMinor: 99_00 }),
      ],
    )
    expect(balances.find((entry) => entry.id === 'checking')?.balanceMinor).toBe(12500)
    expect(balances.find((entry) => entry.id === 'cash')?.balanceMinor).toBe(1500)
  })

  it('calculates budget ranges for weekly, monthly, and yearly periods', () => {
    expect(budgetRange('monthly', '2026-03-15')).toEqual({ start: '2026-03-01', end: '2026-03-31' })
    expect(budgetRange('yearly', '2026-03-15')).toEqual({ start: '2026-01-01', end: '2026-12-31' })
    expect(budgetRange('weekly', '2026-03-15', 1)).toEqual({ start: '2026-03-09', end: '2026-03-15' })
  })

  it('computes budget usage with category and currency filters', () => {
    const budget: Budget = {
      id: 'b1',
      workspaceId: 'ws-1',
      spaceId: 'space-1',
      name: 'Food',
      categoryId: 'food',
      limit: 0,
      limitMinor: 100_00,
      currency: 'USD',
      period: 'monthly',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }
    const usage = budgetUsage(
      budget,
      [
        tx({ type: 'expense', amountMinor: 40_00, categoryId: 'food', date: '2026-03-05' }),
        tx({ type: 'expense', amountMinor: 10_00, categoryId: 'travel', date: '2026-03-06' }),
        tx({ type: 'expense', amountMinor: 20_00, categoryId: 'food', currency: 'EUR', date: '2026-03-07' }),
        tx({ type: 'expense', amountMinor: 20_00, categoryId: 'food', date: '2026-02-28' }),
        tx({ type: 'income', amountMinor: 50_00, categoryId: 'food', date: '2026-03-08' }),
        tx({ type: 'expense', amountMinor: 60_00, categoryId: 'food', date: '2026-03-20' }),
      ],
      '2026-03-15',
    )
    expect(usage).toMatchObject({ spentMinor: 10000, limitMinor: 10000, pct: 100 })
  })

  it('builds a daily expense series ending today', () => {
    const series = dailyExpenseSeries(
      [
        tx({ type: 'expense', amountMinor: 1200, date: '2026-03-02' }),
        tx({ type: 'expense', amountMinor: 800, date: '2026-03-03' }),
        tx({ type: 'income', amountMinor: 5000, date: '2026-03-03' }),
      ],
      3,
      '2026-03-03',
    )
    expect(series).toEqual([
      { date: '2026-03-01', minor: 0 },
      { date: '2026-03-02', minor: 1200 },
      { date: '2026-03-03', minor: 800 },
    ])
  })
})
