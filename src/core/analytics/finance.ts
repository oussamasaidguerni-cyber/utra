import type { Account, Budget, Category, FinancialTransaction, ISODate } from '@/types'
import { addDays, parseISODate, startOfWeek, toISODate } from '@/lib/date'
import { budgetLimitMinor, transactionMinor } from '@/lib/money'

export interface FinanceSummary {
  incomeMinor: number
  expenseMinor: number
  netMinor: number
}

export function summarize(transactions: FinancialTransaction[]): FinanceSummary {
  let incomeMinor = 0
  let expenseMinor = 0
  for (const tx of transactions) {
    const minor = transactionMinor(tx)
    if (tx.type === 'income') incomeMinor += minor
    else expenseMinor += minor
  }
  return { incomeMinor, expenseMinor, netMinor: incomeMinor - expenseMinor }
}

export function byCurrency(transactions: FinancialTransaction[]): Array<{ currency: string } & FinanceSummary> {
  const map = new Map<string, FinancialTransaction[]>()
  for (const tx of transactions) {
    const list = map.get(tx.currency) ?? []
    list.push(tx)
    map.set(tx.currency, list)
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, list]) => ({ currency, ...summarize(list) }))
}

export function monthKey(date: ISODate): string {
  return date.slice(0, 7)
}

export function monthlySeries(
  transactions: FinancialTransaction[],
  months = 6,
  reference: Date = new Date(),
): Array<{ key: string; label: string; incomeMinor: number; expenseMinor: number; netMinor: number }> {
  const result: Array<{ key: string; label: string; incomeMinor: number; expenseMinor: number; netMinor: number }> = []
  for (let offset = months - 1; offset >= 0; offset--) {
    const d = new Date(reference.getFullYear(), reference.getMonth() - offset, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const inMonth = transactions.filter((tx) => monthKey(tx.date) === key)
    const summary = summarize(inMonth)
    result.push({
      key,
      label: d.toLocaleDateString(undefined, { month: 'short' }),
      incomeMinor: summary.incomeMinor,
      expenseMinor: summary.expenseMinor,
      netMinor: summary.netMinor,
    })
  }
  return result
}

export function categoryBreakdown(
  transactions: FinancialTransaction[],
  categories: Category[],
  type: 'income' | 'expense',
  currency: string,
): Array<{ id: string; label: string; minor: number; pct: number }> {
  const filtered = transactions.filter((tx) => tx.type === type && tx.currency === currency)
  const total = filtered.reduce((sum, tx) => sum + transactionMinor(tx), 0)
  const map = new Map<string, number>()
  for (const tx of filtered) {
    const key = tx.categoryId ?? '__none__'
    map.set(key, (map.get(key) ?? 0) + transactionMinor(tx))
  }
  return Array.from(map.entries())
    .map(([key, minor]) => ({
      id: key,
      label: key === '__none__' ? 'Uncategorized' : categories.find((c) => c.id === key)?.name ?? 'Uncategorized',
      minor,
      pct: total === 0 ? 0 : Math.round((minor / total) * 100),
    }))
    .sort((a, b) => b.minor - a.minor)
}

export function accountBalances(accounts: Account[], transactions: FinancialTransaction[]): Array<Account & { balanceMinor: number }> {
  return accounts.map((account) => {
    let balance = account.openingBalanceMinor
    for (const tx of transactions) {
      if (tx.accountId !== account.id) continue
      const minor = transactionMinor(tx)
      balance += tx.type === 'income' ? minor : -minor
    }
    return { ...account, balanceMinor: balance }
  })
}

export function budgetRange(period: Budget['period'], today: ISODate, weekStartsOn: 0 | 1 = 1): { start: ISODate; end: ISODate } {
  const d = parseISODate(today)
  if (period === 'weekly') {
    const start = startOfWeek(d, weekStartsOn)
    const end = new Date(start)
    end.setDate(start.getDate() + 6)
    return { start: toISODate(start), end: toISODate(end) }
  }
  if (period === 'yearly') {
    return { start: `${d.getFullYear()}-01-01`, end: `${d.getFullYear()}-12-31` }
  }
  const start = new Date(d.getFullYear(), d.getMonth(), 1)
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0)
  return { start: toISODate(start), end: toISODate(end) }
}

export function budgetUsage(
  budget: Budget,
  transactions: FinancialTransaction[],
  today: ISODate,
  weekStartsOn: 0 | 1 = 1,
): { spentMinor: number; limitMinor: number; pct: number; start: ISODate; end: ISODate } {
  const { start, end } = budgetRange(budget.period, today, weekStartsOn)
  const spentMinor = transactions
    .filter(
      (tx) =>
        tx.type === 'expense' &&
        tx.currency === budget.currency &&
        (!budget.categoryId || tx.categoryId === budget.categoryId) &&
        tx.date >= start &&
        tx.date <= end,
    )
    .reduce((sum, tx) => sum + transactionMinor(tx), 0)
  const limitMinor = budgetLimitMinor(budget)
  return { spentMinor, limitMinor, pct: limitMinor === 0 ? 0 : Math.round((spentMinor / limitMinor) * 100), start, end }
}

/** Last n days expense totals, useful for a compact real-data trend. */
export function dailyExpenseSeries(transactions: FinancialTransaction[], days: number, today: ISODate): Array<{ date: ISODate; minor: number }> {
  const result: Array<{ date: ISODate; minor: number }> = []
  for (let offset = days - 1; offset >= 0; offset--) {
    const date = addDays(today, -offset)
    const minor = transactions
      .filter((tx) => tx.type === 'expense' && tx.date === date)
      .reduce((sum, tx) => sum + transactionMinor(tx), 0)
    result.push({ date, minor })
  }
  return result
}
