import { db } from '@/core/database/db'
import { createId } from '@/lib/id'
import { nowISO, todayISO } from '@/lib/date'
import { legacyToMinor } from '@/lib/money'
import type { Account, AccountType, Budget, FinancialTransaction, SavingsGoal } from '@/types'
import { activityRepository } from './activity'

export const accountsRepository = {
  async listBySpace(spaceId: string): Promise<Account[]> {
    const items = await db.accounts.where('spaceId').equals(spaceId).toArray()
    return items.filter((a) => !a.archived).sort((a, b) => a.name.localeCompare(b.name))
  },

  async create(input: {
    workspaceId: string
    spaceId: string
    name: string
    type: AccountType
    currency: string
    openingBalanceMinor?: number
  }): Promise<Account> {
    const now = nowISO()
    const account: Account = {
      id: createId(),
      workspaceId: input.workspaceId,
      spaceId: input.spaceId,
      name: input.name.trim(),
      type: input.type,
      currency: input.currency,
      openingBalanceMinor: input.openingBalanceMinor ?? 0,
      archived: false,
      createdAt: now,
      updatedAt: now,
    }
    await db.accounts.add(account)
    return account
  },

  async update(
    id: string,
    patch: Partial<Pick<Account, 'name' | 'type' | 'currency' | 'openingBalanceMinor' | 'archived'>>,
  ): Promise<Account> {
    const existing = await db.accounts.get(id)
    if (!existing) throw new Error('Account not found')
    const next: Account = {
      ...existing,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() || existing.name : existing.name,
      updatedAt: nowISO(),
    }
    await db.accounts.put(next)
    return next
  },

  async remove(id: string): Promise<void> {
    await db.transaction('rw', [db.accounts, db.financialTransactions], async () => {
      await db.financialTransactions.filter((t) => t.accountId === id).modify({ accountId: undefined, updatedAt: nowISO() })
      await db.accounts.delete(id)
    })
  },
}

export interface CreateTransactionInput {
  workspaceId: string
  spaceId: string
  type: 'income' | 'expense'
  amountMinor: number
  currency: string
  accountId?: string
  categoryId?: string
  date?: string
  note?: string
}

export const transactionsRepository = {
  async listBySpace(spaceId: string): Promise<FinancialTransaction[]> {
    const items = await db.financialTransactions.where('spaceId').equals(spaceId).toArray()
    return items.sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt))
  },

  async create(input: CreateTransactionInput): Promise<FinancialTransaction> {
    const now = nowISO()
    const tx: FinancialTransaction = {
      id: createId(),
      workspaceId: input.workspaceId,
      spaceId: input.spaceId,
      type: input.type,
      amount: input.amountMinor / 100,
      amountMinor: input.amountMinor,
      currency: input.currency,
      accountId: input.accountId || undefined,
      categoryId: input.categoryId || undefined,
      date: input.date ?? todayISO(),
      note: input.note?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    }
    await db.financialTransactions.add(tx)
    await activityRepository.record({
      workspaceId: tx.workspaceId,
      spaceId: tx.spaceId,
      type: 'finance.transaction_recorded',
      entityId: tx.id,
      entityType: 'transaction',
      meta: { type: tx.type, amountMinor: input.amountMinor, currency: tx.currency, note: tx.note ?? '' },
    })
    return tx
  },

  async update(
    id: string,
    patch: Partial<Pick<FinancialTransaction, 'type' | 'amountMinor' | 'currency' | 'accountId' | 'categoryId' | 'date' | 'note'>>,
  ): Promise<FinancialTransaction> {
    const existing = await db.financialTransactions.get(id)
    if (!existing) throw new Error('Transaction not found')
    const next: FinancialTransaction = {
      ...existing,
      ...patch,
      amountMinor: patch.amountMinor ?? existing.amountMinor ?? legacyToMinor(existing.amount),
      accountId: patch.accountId !== undefined ? patch.accountId || undefined : existing.accountId,
      categoryId: patch.categoryId !== undefined ? patch.categoryId || undefined : existing.categoryId,
      note: patch.note !== undefined ? patch.note.trim() || undefined : existing.note,
      updatedAt: nowISO(),
    }
    next.amount = (next.amountMinor ?? 0) / 100
    await db.financialTransactions.put(next)
    await activityRepository.record({
      workspaceId: next.workspaceId,
      spaceId: next.spaceId,
      type: 'finance.transaction_updated',
      entityId: next.id,
      entityType: 'transaction',
      meta: { type: next.type, amountMinor: next.amountMinor ?? 0, currency: next.currency, note: next.note ?? '' },
    })
    return next
  },

  async remove(id: string): Promise<void> {
    await db.financialTransactions.delete(id)
  },
}

export const budgetsRepository = {
  async listBySpace(spaceId: string): Promise<Budget[]> {
    const items = await db.budgets.where('spaceId').equals(spaceId).toArray()
    return items.filter((b) => !b.archived).sort((a, b) => a.name.localeCompare(b.name))
  },

  async create(input: {
    workspaceId: string
    spaceId: string
    name: string
    limitMinor: number
    currency: string
    period: Budget['period']
    categoryId?: string
  }): Promise<Budget> {
    const now = nowISO()
    const budget: Budget = {
      id: createId(),
      workspaceId: input.workspaceId,
      spaceId: input.spaceId,
      name: input.name.trim(),
      categoryId: input.categoryId || undefined,
      limit: input.limitMinor / 100,
      limitMinor: input.limitMinor,
      currency: input.currency,
      period: input.period,
      archived: false,
      createdAt: now,
      updatedAt: now,
    }
    await db.budgets.add(budget)
    await activityRepository.record({
      workspaceId: budget.workspaceId,
      spaceId: budget.spaceId,
      type: 'finance.budget_updated',
      entityId: budget.id,
      entityType: 'account',
      meta: { name: budget.name, limitMinor: input.limitMinor, currency: budget.currency },
    })
    return budget
  },

  async update(
    id: string,
    patch: Partial<Pick<Budget, 'name' | 'limitMinor' | 'currency' | 'period' | 'categoryId' | 'archived'>>,
  ): Promise<Budget> {
    const existing = await db.budgets.get(id)
    if (!existing) throw new Error('Budget not found')
    const next: Budget = {
      ...existing,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() || existing.name : existing.name,
      categoryId: patch.categoryId !== undefined ? patch.categoryId || undefined : existing.categoryId,
      updatedAt: nowISO(),
    }
    if (patch.limitMinor !== undefined) next.limit = patch.limitMinor / 100
    await db.budgets.put(next)
    return next
  },

  async remove(id: string): Promise<void> {
    await db.budgets.delete(id)
  },
}

export const savingsGoalsRepository = {
  async listBySpace(spaceId: string): Promise<SavingsGoal[]> {
    const items = await db.savingsGoals.where('spaceId').equals(spaceId).toArray()
    return items.filter((g) => !g.archived).sort((a, b) => a.name.localeCompare(b.name))
  },

  async create(input: {
    workspaceId: string
    spaceId: string
    name: string
    targetMinor: number
    savedMinor?: number
    currency: string
    targetDate?: string
  }): Promise<SavingsGoal> {
    const now = nowISO()
    const goal: SavingsGoal = {
      id: createId(),
      workspaceId: input.workspaceId,
      spaceId: input.spaceId,
      name: input.name.trim(),
      targetMinor: input.targetMinor,
      savedMinor: input.savedMinor ?? 0,
      currency: input.currency,
      targetDate: input.targetDate || undefined,
      archived: false,
      createdAt: now,
      updatedAt: now,
    }
    await db.savingsGoals.add(goal)
    await activityRepository.record({
      workspaceId: goal.workspaceId,
      spaceId: goal.spaceId,
      type: 'finance.savings_updated',
      entityId: goal.id,
      entityType: 'account',
      meta: { name: goal.name, targetMinor: goal.targetMinor, currency: goal.currency },
    })
    return goal
  },

  async update(
    id: string,
    patch: Partial<Pick<SavingsGoal, 'name' | 'targetMinor' | 'savedMinor' | 'currency' | 'targetDate' | 'archived'>>,
  ): Promise<SavingsGoal> {
    const existing = await db.savingsGoals.get(id)
    if (!existing) throw new Error('Savings goal not found')
    const next: SavingsGoal = {
      ...existing,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() || existing.name : existing.name,
      targetDate: patch.targetDate !== undefined ? patch.targetDate || undefined : existing.targetDate,
      updatedAt: nowISO(),
    }
    await db.savingsGoals.put(next)
    return next
  },

  async remove(id: string): Promise<void> {
    await db.savingsGoals.delete(id)
  },
}
