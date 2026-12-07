import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/core/database/db'
import { bootstrapDatabase } from '@/core/database/bootstrap'
import {
  accountsRepository,
  budgetsRepository,
  savingsGoalsRepository,
  transactionsRepository,
} from './finance'
import { accountBalances, budgetUsage, summarize } from '@/core/analytics/finance'

describe('finance repository precision', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('stores transactions as exact integer minor units', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id

    const a = await transactionsRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      type: 'expense',
      amountMinor: 19_99,
      currency: 'USD',
      date: '2026-03-01',
    })
    const b = await transactionsRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      type: 'income',
      amountMinor: 100_00,
      currency: 'USD',
      date: '2026-03-02',
    })

    expect(a.amountMinor).toBe(1999)
    expect(a.amount).toBeCloseTo(19.99)
    expect(b.amountMinor).toBe(10000)

    const summary = summarize(await transactionsRepository.listBySpace(spaceId))
    expect(summary.incomeMinor).toBe(10000)
    expect(summary.expenseMinor).toBe(1999)
    expect(summary.netMinor).toBe(8001)
  })

  it('updates amounts without introducing float drift', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id
    const created = await transactionsRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      type: 'expense',
      amountMinor: 0,
      currency: 'USD',
    })
    const updated = await transactionsRepository.update(created.id, { amountMinor: 10 })
    expect(updated.amountMinor).toBe(10)
    expect(updated.amount).toBe(0.1)
  })

  it('derives account balances from precise transactions and detaches on delete', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id
    const account = await accountsRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      name: 'Checking',
      type: 'bank',
      currency: 'USD',
      openingBalanceMinor: 100_00,
    })
    await transactionsRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      type: 'income',
      amountMinor: 25_00,
      currency: 'USD',
      accountId: account.id,
    })
    await transactionsRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      type: 'expense',
      amountMinor: 40_00,
      currency: 'USD',
      accountId: account.id,
    })

    const accounts = await accountsRepository.listBySpace(spaceId)
    const balances = accountBalances(accounts, await transactionsRepository.listBySpace(spaceId))
    expect(balances.find((entry) => entry.id === account.id)?.balanceMinor).toBe(8500)

    await accountsRepository.remove(account.id)
    const remaining = await transactionsRepository.listBySpace(spaceId)
    expect(remaining.every((tx) => tx.accountId === undefined)).toBe(true)
    expect(await accountsRepository.listBySpace(spaceId)).toHaveLength(0)
  })

  it('stores precise budget limits and savings targets', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id

    const budget = await budgetsRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      name: 'Food',
      limitMinor: 250_50,
      currency: 'USD',
      period: 'monthly',
    })
    await transactionsRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      type: 'expense',
      amountMinor: 100_25,
      currency: 'USD',
      date: '2026-03-10',
    })
    const usage = budgetUsage(budget, await transactionsRepository.listBySpace(spaceId), '2026-03-15')
    expect(usage.limitMinor).toBe(25050)
    expect(usage.spentMinor).toBe(10025)
    expect(usage.pct).toBe(40)

    const goal = await savingsGoalsRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      name: 'Emergency fund',
      targetMinor: 1000_00,
      savedMinor: 250_00,
      currency: 'USD',
    })
    expect(goal.targetMinor).toBe(100000)
    expect(goal.savedMinor).toBe(25000)
    const edits = await savingsGoalsRepository.update(goal.id, { savedMinor: 300_00 })
    expect(edits.savedMinor).toBe(30000)
  })
})
