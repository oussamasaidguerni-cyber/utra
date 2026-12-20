import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Plus,
  Wallet,
  Trash2,
  Pencil,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Search,
  Target,
  Landmark,
  CreditCard,
  Banknote,
} from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, TextArea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Badge } from '@/components/ui/Badge'
import { confirmDialog } from '@/components/ui/ConfirmDialog'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { accountsRepository, budgetsRepository, savingsGoalsRepository, transactionsRepository } from '@/core/repositories/finance'
import { categoriesRepository } from '@/core/repositories/categories'
import { accountBalances, budgetUsage, categoryBreakdown, monthlySeries, summarize } from '@/core/analytics/finance'
import { formatMinor, minorToInput, parseAmountToMinor, transactionMinor, budgetLimitMinor } from '@/lib/money'
import { formatDateMedium, todayISO } from '@/lib/date'
import type { Account, AccountType, Budget, Category, FinancialTransaction, SavingsGoal } from '@/types'
import { cn } from '@/lib/cn'

type Tab = 'overview' | 'ledger' | 'budgets' | 'accounts' | 'savings'

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'ledger', label: 'Ledger' },
  { id: 'budgets', label: 'Budgets' },
  { id: 'accounts', label: 'Accounts' },
  { id: 'savings', label: 'Savings' },
]

const COMMON_CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'JPY', 'BRL', 'NGN', 'ZAR']

const ACCOUNT_TYPES: Array<{ value: AccountType; label: string }> = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank', label: 'Bank' },
  { value: 'card', label: 'Card' },
  { value: 'savings', label: 'Savings' },
  { value: 'other', label: 'Other' },
]

interface TxForm {
  type: 'income' | 'expense'
  amount: string
  currency: string
  date: string
  accountId: string
  categoryId: string
  note: string
}

interface BudgetForm {
  name: string
  limit: string
  currency: string
  period: Budget['period']
  categoryId: string
}

interface AccountForm {
  name: string
  type: AccountType
  currency: string
  openingBalance: string
}

interface SavingsForm {
  name: string
  target: string
  saved: string
  currency: string
  targetDate: string
}

function monthLabel(key: string): string {
  const [year, month] = key.split('-').map(Number)
  return new Date(year, (month || 1) - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}

function accountIcon(type: AccountType) {
  if (type === 'cash') return <Banknote size={16} />
  if (type === 'card') return <CreditCard size={16} />
  if (type === 'savings') return <PiggyBank size={16} />
  return <Landmark size={16} />
}

export function FinancePage() {
  const workspace = useAppStore((s) => s.workspace)
  const settings = useAppStore((s) => s.settings)
  const spaceId = settings?.activeSpaceId
  const weekStartsOn = settings?.weekStartsOn ?? 1

  const { data: transactions, refresh: refreshTransactions } = useRepoQuery(
    () => (spaceId ? transactionsRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )
  const { data: accounts, refresh: refreshAccounts } = useRepoQuery(
    () => (spaceId ? accountsRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )
  const { data: budgets, refresh: refreshBudgets } = useRepoQuery(
    () => (spaceId ? budgetsRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )
  const { data: savingsGoals, refresh: refreshSavings } = useRepoQuery(
    () => (spaceId ? savingsGoalsRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )
  const { data: categories, refresh: refreshCategories } = useRepoQuery(
    () => (spaceId ? categoriesRepository.listBySpace(spaceId, 'finance') : Promise.resolve([])),
    [spaceId],
  )

  const [tab, setTab] = useState<Tab>('overview')
  const [currencyOverride, setCurrencyOverride] = useState<string | null>(null)
  const preferredCurrency = settings?.currency ?? 'USD'
  const currency = currencyOverride ?? preferredCurrency
  const [month, setMonth] = useState(todayISO().slice(0, 7))
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [accountFilter, setAccountFilter] = useState('all')

  const [txOpen, setTxOpen] = useState(false)
  const [editingTx, setEditingTx] = useState<FinancialTransaction | null>(null)
  const [txForm, setTxForm] = useState<TxForm>({ type: 'expense', amount: '', currency: preferredCurrency, date: todayISO(), accountId: '', categoryId: '', note: '' })
  const [txError, setTxError] = useState<string | null>(null)

  const [budgetOpen, setBudgetOpen] = useState(false)
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null)
  const [budgetForm, setBudgetForm] = useState<BudgetForm>({ name: '', limit: '', currency: preferredCurrency, period: 'monthly', categoryId: '' })

  const [accountOpen, setAccountOpen] = useState(false)
  const [editingAccount, setEditingAccount] = useState<Account | null>(null)
  const [accountForm, setAccountForm] = useState<AccountForm>({ name: '', type: 'bank', currency: preferredCurrency, openingBalance: '0.00' })

  const [savingsOpen, setSavingsOpen] = useState(false)
  const [editingSavings, setEditingSavings] = useState<SavingsGoal | null>(null)
  const [savingsForm, setSavingsForm] = useState<SavingsForm>({ name: '', target: '', saved: '0.00', currency: preferredCurrency, targetDate: '' })

  const [categoryOpen, setCategoryOpen] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openNewTransaction('expense')
      setSearchParams({}, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, setSearchParams])

  const txItems = transactions ?? []
  const accountItems = accounts ?? []
  const budgetItems = budgets ?? []
  const savingsItems = savingsGoals ?? []
  const categoryItems = categories ?? []

  const currencies = useMemo(() => {
    const set = new Set<string>([preferredCurrency, ...COMMON_CURRENCIES])
    for (const account of accountItems) set.add(account.currency)
    for (const tx of txItems) set.add(tx.currency)
    for (const budget of budgetItems) set.add(budget.currency)
    for (const goal of savingsItems) set.add(goal.currency)
    return Array.from(set)
  }, [preferredCurrency, accountItems, txItems, budgetItems, savingsItems])

  const currencyTransactions = useMemo(() => txItems.filter((tx) => tx.currency === currency), [txItems, currency])
  const monthTransactions = useMemo(
    () => currencyTransactions.filter((tx) => tx.date.slice(0, 7) === month),
    [currencyTransactions, month],
  )
  const monthSummary = useMemo(() => summarize(monthTransactions), [monthTransactions])
  const trend = useMemo(
    () => monthlySeries(currencyTransactions, 6, new Date(`${month}-01T00:00:00`)),
    [currencyTransactions, month],
  )
  const maxTrend = Math.max(1, ...trend.flatMap((entry) => [entry.incomeMinor, entry.expenseMinor]))
  const expenseBreakdown = useMemo(
    () => categoryBreakdown(monthTransactions, categoryItems, 'expense', currency),
    [monthTransactions, categoryItems, currency],
  )
  const balances = useMemo(() => accountBalances(accountItems, txItems), [accountItems, txItems])

  const filteredTransactions = useMemo(() => {
    const q = query.trim().toLowerCase()
    return currencyTransactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false
      if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false
      if (accountFilter !== 'all' && tx.accountId !== accountFilter) return false
      if (!q) return true
      const category = categoryItems.find((category) => category.id === tx.categoryId)?.name ?? ''
      return `${tx.note ?? ''} ${category}`.toLowerCase().includes(q)
    })
  }, [currencyTransactions, query, typeFilter, categoryFilter, accountFilter, categoryItems])

  const filteredSummary = useMemo(() => summarize(filteredTransactions), [filteredTransactions])

  const categoryName = (id?: string) => categoryItems.find((category) => category.id === id)?.name
  const accountName = (id?: string) => accountItems.find((account) => account.id === id)?.name

  function openNewTransaction(type: 'income' | 'expense' = 'expense') {
    setEditingTx(null)
    setTxError(null)
    setTxForm({
      type,
      amount: '',
      currency,
      date: todayISO(),
      accountId: '',
      categoryId: '',
      note: '',
    })
    setTxOpen(true)
  }

  function openEditTransaction(tx: FinancialTransaction) {
    setEditingTx(tx)
    setTxError(null)
    setTxForm({
      type: tx.type,
      amount: minorToInput(transactionMinor(tx)),
      currency: tx.currency,
      date: tx.date,
      accountId: tx.accountId ?? '',
      categoryId: tx.categoryId ?? '',
      note: tx.note ?? '',
    })
    setTxOpen(true)
  }

  async function submitTransaction() {
    if (!workspace || !spaceId) return
    const minor = parseAmountToMinor(txForm.amount)
    if (minor === null || minor <= 0) {
      setTxError('Enter a valid positive amount with up to two decimal places.')
      return
    }
    if (!txForm.date) {
      setTxError('Choose a date for this transaction.')
      return
    }
    setTxError(null)
    if (editingTx) {
      await transactionsRepository.update(editingTx.id, {
        type: txForm.type,
        amountMinor: minor,
        currency: txForm.currency,
        date: txForm.date,
        accountId: txForm.accountId || undefined,
        categoryId: txForm.categoryId || undefined,
        note: txForm.note,
      })
    } else {
      await transactionsRepository.create({
        workspaceId: workspace.id,
        spaceId,
        type: txForm.type,
        amountMinor: minor,
        currency: txForm.currency,
        date: txForm.date,
        accountId: txForm.accountId || undefined,
        categoryId: txForm.categoryId || undefined,
        note: txForm.note,
      })
    }
    setTxOpen(false)
    await refreshTransactions()
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }

  async function removeTransaction(tx: FinancialTransaction) {
    const ok = await confirmDialog({
      title: 'Delete transaction',
      description: 'Delete this transaction? This cannot be undone.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    await transactionsRepository.remove(tx.id)
    await refreshTransactions()
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }

  function openNewBudget() {
    setEditingBudget(null)
    setBudgetForm({ name: '', limit: '', currency, period: 'monthly', categoryId: '' })
    setBudgetOpen(true)
  }

  function openEditBudget(budget: Budget) {
    setEditingBudget(budget)
    setBudgetForm({
      name: budget.name,
      limit: minorToInput(budgetLimitMinor(budget)),
      currency: budget.currency,
      period: budget.period,
      categoryId: budget.categoryId ?? '',
    })
    setBudgetOpen(true)
  }

  async function submitBudget() {
    if (!workspace || !spaceId || !budgetForm.name.trim()) return
    const minor = parseAmountToMinor(budgetForm.limit)
    if (minor === null || minor <= 0) return
    if (editingBudget) {
      await budgetsRepository.update(editingBudget.id, {
        name: budgetForm.name,
        limitMinor: minor,
        currency: budgetForm.currency,
        period: budgetForm.period,
        categoryId: budgetForm.categoryId || undefined,
      })
    } else {
      await budgetsRepository.create({
        workspaceId: workspace.id,
        spaceId,
        name: budgetForm.name,
        limitMinor: minor,
        currency: budgetForm.currency,
        period: budgetForm.period,
        categoryId: budgetForm.categoryId || undefined,
      })
    }
    setBudgetOpen(false)
    await refreshBudgets()
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }

  async function removeBudget(budget: Budget) {
    const ok = await confirmDialog({
      title: 'Delete budget',
      description: `Delete "${budget.name}"? Transaction history is not affected.`,
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    await budgetsRepository.remove(budget.id)
    await refreshBudgets()
  }

  function openNewAccount() {
    setEditingAccount(null)
    setAccountForm({ name: '', type: 'bank', currency, openingBalance: '0.00' })
    setAccountOpen(true)
  }

  function openEditAccount(account: Account) {
    setEditingAccount(account)
    setAccountForm({
      name: account.name,
      type: account.type,
      currency: account.currency,
      openingBalance: minorToInput(account.openingBalanceMinor),
    })
    setAccountOpen(true)
  }

  async function submitAccount() {
    if (!workspace || !spaceId || !accountForm.name.trim()) return
    const opening = parseAmountToMinor(accountForm.openingBalance)
    if (opening === null) return
    if (editingAccount) {
      await accountsRepository.update(editingAccount.id, {
        name: accountForm.name,
        type: accountForm.type,
        currency: accountForm.currency,
        openingBalanceMinor: opening,
      })
    } else {
      await accountsRepository.create({
        workspaceId: workspace.id,
        spaceId,
        name: accountForm.name,
        type: accountForm.type,
        currency: accountForm.currency,
        openingBalanceMinor: opening,
      })
    }
    setAccountOpen(false)
    await refreshAccounts()
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }

  async function removeAccount(account: Account) {
    const ok = await confirmDialog({
      title: 'Delete account',
      description: `Delete "${account.name}"? Transactions stay in the ledger but will no longer be linked to this account.`,
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    await accountsRepository.remove(account.id)
    await refreshAccounts()
    await refreshTransactions()
  }

  function openNewSavings() {
    setEditingSavings(null)
    setSavingsForm({ name: '', target: '', saved: '0.00', currency, targetDate: '' })
    setSavingsOpen(true)
  }

  function openEditSavings(goal: SavingsGoal) {
    setEditingSavings(goal)
    setSavingsForm({
      name: goal.name,
      target: minorToInput(goal.targetMinor),
      saved: minorToInput(goal.savedMinor),
      currency: goal.currency,
      targetDate: goal.targetDate ?? '',
    })
    setSavingsOpen(true)
  }

  async function submitSavings() {
    if (!workspace || !spaceId || !savingsForm.name.trim()) return
    const target = parseAmountToMinor(savingsForm.target)
    const saved = parseAmountToMinor(savingsForm.saved)
    if (target === null || target <= 0 || saved === null || saved < 0) return
    if (editingSavings) {
      await savingsGoalsRepository.update(editingSavings.id, {
        name: savingsForm.name,
        targetMinor: target,
        savedMinor: saved,
        currency: savingsForm.currency,
        targetDate: savingsForm.targetDate || undefined,
      })
    } else {
      await savingsGoalsRepository.create({
        workspaceId: workspace.id,
        spaceId,
        name: savingsForm.name,
        targetMinor: target,
        savedMinor: saved,
        currency: savingsForm.currency,
        targetDate: savingsForm.targetDate || undefined,
      })
    }
    setSavingsOpen(false)
    await refreshSavings()
  }

  async function removeSavings(goal: SavingsGoal) {
    const ok = await confirmDialog({
      title: 'Delete savings goal',
      description: `Delete "${goal.name}"? This cannot be undone.`,
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    await savingsGoalsRepository.remove(goal.id)
    await refreshSavings()
  }

  async function addCategory() {
    if (!workspace || !spaceId || !newCategoryName.trim()) return
    await categoriesRepository.create({ workspaceId: workspace.id, spaceId, kind: 'finance', name: newCategoryName })
    setNewCategoryName('')
    setCategoryOpen(false)
    await refreshCategories()
  }

  const hasAnyData = txItems.length > 0 || budgetItems.length > 0 || accountItems.length > 0 || savingsItems.length > 0

  return (
    <div>
      <PageHeader
        eyebrow="Module"
        title="Finance"
        subtitle="A precise local ledger with accounts, budgets, and savings goals."
        actions={<Button variant="primary" onClick={() => openNewTransaction()}><Plus size={15} />New transaction</Button>}
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={cn(
                'rounded-[6px] border px-3 py-1.5 text-[12px]',
                tab === item.id ? 'border-[#7A808A] bg-[var(--surface-hover)] text-[var(--text)]' : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text)]',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
          <div className="w-[calc(50%-4px)] sm:w-[120px]">
            <Select value={currency} onChange={(e) => setCurrencyOverride(e.target.value)} aria-label="Display currency">
              {currencies.map((item) => <option key={item} value={item}>{item}</option>)}
            </Select>
          </div>
          {tab === 'overview' ? (
            <div className="w-[calc(50%-4px)] sm:w-[180px]">
              <Input type="month" value={month} onChange={(e) => setMonth(e.target.value || todayISO().slice(0, 7))} aria-label="Summary month" />
            </div>
          ) : null}
        </div>
      </div>

      {tab === 'overview' ? (
        !hasAnyData ? (
          <EmptyState
            icon={<Wallet size={22} />}
            title="No financial records yet"
            description="Add an account, record a transaction, and create budgets to see real summaries here."
            action={<Button variant="primary" onClick={() => openNewTransaction()}><Plus size={15} />Add transaction</Button>}
          />
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <SummaryCard label="Income" value={formatMinor(monthSummary.incomeMinor, currency)} detail={monthLabel(month)} tone="success" icon={<TrendingUp size={15} />} />
              <SummaryCard label="Expenses" value={formatMinor(monthSummary.expenseMinor, currency)} detail={monthLabel(month)} tone="danger" icon={<TrendingDown size={15} />} />
              <SummaryCard label="Net" value={formatMinor(monthSummary.netMinor, currency)} detail={`${monthTransactions.length} transactions`} tone={monthSummary.netMinor >= 0 ? 'success' : 'danger'} icon={<Wallet size={15} />} />
            </div>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
              <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
                <h2 className="text-[14px] font-medium text-[var(--text)]">Six-month trend</h2>
                <p className="mt-1 text-[12px] text-[var(--text-muted)]">Income and expenses in {currency}, based on recorded transactions.</p>
                <div className="mt-5 flex h-[180px] items-end gap-3">
                  {trend.map((entry) => (
                    <div key={entry.key} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                      <div className="flex h-full w-full items-end justify-center gap-1">
                        <div
                          className="w-2.5 rounded-t-[2px] bg-[rgba(127,176,138,0.65)]"
                          style={{ height: `${Math.max(2, (entry.incomeMinor / maxTrend) * 100)}%` }}
                          title={`Income ${formatMinor(entry.incomeMinor, currency)}`}
                        />
                        <div
                          className="w-2.5 rounded-t-[2px] bg-[rgba(212,106,106,0.6)]"
                          style={{ height: `${Math.max(2, (entry.expenseMinor / maxTrend) * 100)}%` }}
                          title={`Expenses ${formatMinor(entry.expenseMinor, currency)}`}
                        />
                      </div>
                      <span className="text-[10px] text-[var(--text-muted)]">{entry.label}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-4 text-[10px] text-[var(--text-muted)]">
                  <span><span className="text-[var(--success)]">■</span> Income</span>
                  <span><span className="text-[#D89A9A]">■</span> Expenses</span>
                </div>
              </section>

              <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[14px] font-medium text-[var(--text)]">Expense categories</h2>
                    <p className="mt-1 text-[12px] text-[var(--text-muted)]">{monthLabel(month)}</p>
                  </div>
                  <button onClick={() => setCategoryOpen(true)} className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"><Plus size={12} />Category</button>
                </div>
                {expenseBreakdown.length === 0 ? (
                  <p className="mt-4 text-[13px] text-[var(--text-muted)]">No expenses recorded for this month.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {expenseBreakdown.slice(0, 6).map((entry) => (
                      <div key={entry.id}>
                        <div className="flex items-center justify-between gap-3 text-[12px]">
                          <span className="truncate text-[var(--text-secondary)]">{entry.label}</span>
                          <span className="shrink-0 tabular-nums text-[var(--text-muted)]">{formatMinor(entry.minor, currency)}</span>
                        </div>
                        <div className="mt-1.5 h-1.5 rounded-full bg-[#23272D]">
                          <div className="h-1.5 rounded-full bg-[#AEB4BD]" style={{ width: `${Math.max(1, entry.pct)}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
              <h2 className="text-[14px] font-medium text-[var(--text)]">Recent transactions</h2>
              {currencyTransactions.length === 0 ? (
                <p className="mt-3 text-[13px] text-[var(--text-muted)]">No {currency} transactions recorded yet.</p>
              ) : (
                <div className="mt-4 space-y-2">
                  {currencyTransactions.slice(0, 5).map((tx) => (
                    <TransactionRow key={tx.id} tx={tx} categoryName={categoryName(tx.categoryId)} accountName={accountName(tx.accountId)} onEdit={() => openEditTransaction(tx)} onDelete={() => void removeTransaction(tx)} />
                  ))}
                </div>
              )}
            </section>
          </div>
        )
      ) : null}

      {tab === 'ledger' ? (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes or categories..." className="pl-9" />
            </div>
            <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="all">All types</option>
              <option value="expense">Expenses</option>
              <option value="income">Income</option>
            </Select>
            <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="all">All categories</option>
              {categoryItems.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </Select>
            <Select value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)}>
              <option value="all">All accounts</option>
              {accountItems.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[12px] text-[var(--text-muted)]">
            <span>{filteredTransactions.length} transactions</span>
            <span>Income <span className="tabular-nums text-[var(--success)]">{formatMinor(filteredSummary.incomeMinor, currency)}</span></span>
            <span>Expenses <span className="tabular-nums text-[#D89A9A]">{formatMinor(filteredSummary.expenseMinor, currency)}</span></span>
            <span>Net <span className="tabular-nums text-[var(--text-secondary)]">{formatMinor(filteredSummary.netMinor, currency)}</span></span>
          </div>

          {filteredTransactions.length === 0 ? (
            currencyTransactions.length === 0 ? (
              <EmptyState
                icon={<Wallet size={22} />}
                title={`No ${currency} transactions yet`}
                description="Record income or an expense to build the ledger."
                action={<Button variant="primary" onClick={() => openNewTransaction()}><Plus size={15} />Add transaction</Button>}
              />
            ) : (
              <EmptyState icon={<Search size={22} />} title="No matching transactions" description="Adjust the search or filters to see more of the ledger." />
            )
          ) : (
            <div className="overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
              <ul className="divide-y divide-[var(--border-subtle)]">
                {filteredTransactions.map((tx) => (
                  <li key={tx.id}>
                    <TransactionRow tx={tx} categoryName={categoryName(tx.categoryId)} accountName={accountName(tx.accountId)} onEdit={() => openEditTransaction(tx)} onDelete={() => void removeTransaction(tx)} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : null}

      {tab === 'budgets' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[12px] text-[var(--text-muted)]">Budgets use current period spending from recorded expenses.</p>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setCategoryOpen(true)}><Plus size={13} />Category</Button>
              <Button size="sm" variant="secondary" onClick={openNewBudget}><Plus size={13} />New budget</Button>
            </div>
          </div>
          {budgetItems.length === 0 ? (
            <EmptyState
              icon={<Target size={22} />}
              title="No budgets yet"
              description="Create a monthly, weekly, or yearly limit to track spending against a real target."
              action={<Button variant="primary" onClick={openNewBudget}><Plus size={15} />Create budget</Button>}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {budgetItems.map((budget) => {
                const usage = budgetUsage(budget, txItems, todayISO(), weekStartsOn)
                const over = usage.pct > 100
                return (
                  <section key={budget.id} className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="truncate text-[14px] font-medium text-[var(--text)]">{budget.name}</h2>
                        <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                          {budget.period} · {budget.categoryId ? categoryName(budget.categoryId) ?? 'Category' : 'All categories'} · {budget.currency}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button onClick={() => openEditBudget(budget)} className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]" aria-label="Edit budget"><Pencil size={14} /></button>
                        <button onClick={() => void removeBudget(budget)} className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[rgba(212,106,106,0.08)] hover:text-[#D89A9A]" aria-label="Delete budget"><Trash2 size={14} /></button>
                      </div>
                    </div>
                    <div className="mt-4 flex items-end justify-between gap-3">
                      <p className="text-[22px] font-semibold tabular-nums text-[var(--text)]">{formatMinor(usage.spentMinor, budget.currency)}</p>
                      <p className="text-[12px] tabular-nums text-[var(--text-muted)]">of {formatMinor(usage.limitMinor, budget.currency)}</p>
                    </div>
                    <div className="mt-3 h-2 rounded-full bg-[#23272D]">
                      <div
                        className={cn('h-2 rounded-full', over ? 'bg-[#D46A6A]' : 'bg-[#AEB4BD]')}
                        style={{ width: `${Math.min(100, Math.max(1, usage.pct))}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      <span className={over ? 'text-[#D89A9A]' : 'text-[var(--text-muted)]'}>{usage.pct}% used</span>
                      <span className="text-[var(--text-muted)]">{formatDateMedium(usage.start)} – {formatDateMedium(usage.end)}</span>
                    </div>
                  </section>
                )
              })}
            </div>
          )}
        </div>
      ) : null}

      {tab === 'accounts' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" variant="secondary" onClick={openNewAccount}><Plus size={13} />New account</Button>
          </div>
          {accountItems.length === 0 ? (
            <EmptyState
              icon={<Landmark size={22} />}
              title="No accounts yet"
              description="Add cash, bank, card, or savings accounts to see derived balances from real transactions."
              action={<Button variant="primary" onClick={openNewAccount}><Plus size={15} />Add account</Button>}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {balances.map((account) => (
                <section key={account.id} className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-[var(--text-muted)]">{accountIcon(account.type)}</span>
                      <div className="min-w-0">
                        <h2 className="truncate text-[14px] font-medium text-[var(--text)]">{account.name}</h2>
                        <p className="text-[11px] capitalize text-[var(--text-muted)]">{account.type}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button onClick={() => openEditAccount(account)} className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]" aria-label="Edit account"><Pencil size={14} /></button>
                      <button onClick={() => void removeAccount(account)} className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[rgba(212,106,106,0.08)] hover:text-[#D89A9A]" aria-label="Delete account"><Trash2 size={14} /></button>
                    </div>
                  </div>
                  <p className="mt-4 text-[22px] font-semibold tabular-nums text-[var(--text)]">{formatMinor(account.balanceMinor, account.currency)}</p>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">Opening {formatMinor(account.openingBalanceMinor, account.currency)} · {account.currency}</p>
                </section>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {tab === 'savings' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" variant="secondary" onClick={openNewSavings}><Plus size={13} />New goal</Button>
          </div>
          {savingsItems.length === 0 ? (
            <EmptyState
              icon={<PiggyBank size={22} />}
              title="No savings goals yet"
              description="Set a target and track progress toward it with precise amounts."
              action={<Button variant="primary" onClick={openNewSavings}><Plus size={15} />Create goal</Button>}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {savingsItems.map((goal) => {
                const pct = goal.targetMinor === 0 ? 0 : Math.min(100, Math.round((goal.savedMinor / goal.targetMinor) * 100))
                return (
                  <section key={goal.id} className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="truncate text-[14px] font-medium text-[var(--text)]">{goal.name}</h2>
                        <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                          {goal.targetDate ? `Target ${formatDateMedium(goal.targetDate)}` : 'No target date'} · {goal.currency}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button onClick={() => openEditSavings(goal)} className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]" aria-label="Edit savings goal"><Pencil size={14} /></button>
                        <button onClick={() => void removeSavings(goal)} className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[rgba(212,106,106,0.08)] hover:text-[#D89A9A]" aria-label="Delete savings goal"><Trash2 size={14} /></button>
                      </div>
                    </div>
                    <div className="mt-4 flex items-end justify-between gap-3">
                      <p className="text-[22px] font-semibold tabular-nums text-[var(--text)]">{formatMinor(goal.savedMinor, goal.currency)}</p>
                      <p className="text-[12px] tabular-nums text-[var(--text-muted)]">of {formatMinor(goal.targetMinor, goal.currency)}</p>
                    </div>
                    <div className="mt-3 h-2 rounded-full bg-[#23272D]">
                      <div className="h-2 rounded-full bg-[#AEB4BD]" style={{ width: `${Math.max(1, pct)}%` }} />
                    </div>
                    <p className="mt-2 text-[11px] text-[var(--text-muted)]">{pct}% saved</p>
                  </section>
                )
              })}
            </div>
          )}
        </div>
      ) : null}

      <Dialog
        open={txOpen}
        onClose={() => setTxOpen(false)}
        title={editingTx ? 'Edit transaction' : 'New transaction'}
        description="Amounts are stored as precise integer minor units."
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Type</label>
              <Select value={txForm.type} onChange={(e) => setTxForm((current) => ({ ...current, type: e.target.value as 'income' | 'expense' }))}>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Amount</label>
              <Input inputMode="decimal" value={txForm.amount} onChange={(e) => setTxForm((current) => ({ ...current, amount: e.target.value }))} placeholder="0.00" autoFocus />
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Currency</label>
              <Select value={txForm.currency} onChange={(e) => setTxForm((current) => ({ ...current, currency: e.target.value }))}>
                {currencies.map((item) => <option key={item} value={item}>{item}</option>)}
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Date</label>
              <Input type="date" value={txForm.date} onChange={(e) => setTxForm((current) => ({ ...current, date: e.target.value }))} />
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Account</label>
              <Select
                value={txForm.accountId}
                onChange={(e) => {
                  const account = accountItems.find((item) => item.id === e.target.value)
                  setTxForm((current) => ({ ...current, accountId: e.target.value, currency: account?.currency ?? current.currency }))
                }}
              >
                <option value="">No account</option>
                {accountItems.map((account) => <option key={account.id} value={account.id}>{account.name} ({account.currency})</option>)}
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Category</label>
              <div className="flex gap-2">
                <Select value={txForm.categoryId} onChange={(e) => setTxForm((current) => ({ ...current, categoryId: e.target.value }))}>
                  <option value="">No category</option>
                  {categoryItems.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </Select>
                <button onClick={() => setCategoryOpen(true)} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]" title="New category"><Plus size={14} /></button>
              </div>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Note</label>
            <Input value={txForm.note} onChange={(e) => setTxForm((current) => ({ ...current, note: e.target.value }))} placeholder="What was this for?" />
          </div>
          {txError ? <p className="text-[12px] text-[#D89A9A]">{txError}</p> : null}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setTxOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => void submitTransaction()}>{editingTx ? 'Save changes' : 'Save transaction'}</Button>
        </div>
      </Dialog>

      <Dialog
        open={budgetOpen}
        onClose={() => setBudgetOpen(false)}
        title={editingBudget ? 'Edit budget' : 'New budget'}
        description="Budgets track current-period expenses for their currency."
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Name</label>
            <Input value={budgetForm.name} onChange={(e) => setBudgetForm((current) => ({ ...current, name: e.target.value }))} placeholder="Groceries, rent, travel..." autoFocus />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Limit</label>
              <Input inputMode="decimal" value={budgetForm.limit} onChange={(e) => setBudgetForm((current) => ({ ...current, limit: e.target.value }))} placeholder="0.00" />
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Currency</label>
              <Select value={budgetForm.currency} onChange={(e) => setBudgetForm((current) => ({ ...current, currency: e.target.value }))}>
                {currencies.map((item) => <option key={item} value={item}>{item}</option>)}
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Period</label>
              <Select value={budgetForm.period} onChange={(e) => setBudgetForm((current) => ({ ...current, period: e.target.value as Budget['period'] }))}>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Category</label>
              <Select value={budgetForm.categoryId} onChange={(e) => setBudgetForm((current) => ({ ...current, categoryId: e.target.value }))}>
                <option value="">All categories</option>
                {categoryItems.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </Select>
            </div>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setBudgetOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => void submitBudget()} disabled={!budgetForm.name.trim() || parseAmountToMinor(budgetForm.limit) === null}>{editingBudget ? 'Save changes' : 'Create budget'}</Button>
        </div>
      </Dialog>

      <Dialog
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        title={editingAccount ? 'Edit account' : 'New account'}
        description="Balances combine the opening balance with linked transactions."
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Name</label>
            <Input value={accountForm.name} onChange={(e) => setAccountForm((current) => ({ ...current, name: e.target.value }))} placeholder="Main checking" autoFocus />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Type</label>
              <Select value={accountForm.type} onChange={(e) => setAccountForm((current) => ({ ...current, type: e.target.value as AccountType }))}>
                {ACCOUNT_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Currency</label>
              <Select value={accountForm.currency} onChange={(e) => setAccountForm((current) => ({ ...current, currency: e.target.value }))}>
                {currencies.map((item) => <option key={item} value={item}>{item}</option>)}
              </Select>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Opening balance</label>
            <Input inputMode="decimal" value={accountForm.openingBalance} onChange={(e) => setAccountForm((current) => ({ ...current, openingBalance: e.target.value }))} placeholder="0.00" />
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setAccountOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => void submitAccount()} disabled={!accountForm.name.trim() || parseAmountToMinor(accountForm.openingBalance) === null}>{editingAccount ? 'Save changes' : 'Create account'}</Button>
        </div>
      </Dialog>

      <Dialog
        open={savingsOpen}
        onClose={() => setSavingsOpen(false)}
        title={editingSavings ? 'Edit savings goal' : 'New savings goal'}
        description="Track saved progress toward a precise target amount."
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Name</label>
            <Input value={savingsForm.name} onChange={(e) => setSavingsForm((current) => ({ ...current, name: e.target.value }))} placeholder="Emergency fund, trip..." autoFocus />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Target amount</label>
              <Input inputMode="decimal" value={savingsForm.target} onChange={(e) => setSavingsForm((current) => ({ ...current, target: e.target.value }))} placeholder="0.00" />
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Saved so far</label>
              <Input inputMode="decimal" value={savingsForm.saved} onChange={(e) => setSavingsForm((current) => ({ ...current, saved: e.target.value }))} placeholder="0.00" />
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Currency</label>
              <Select value={savingsForm.currency} onChange={(e) => setSavingsForm((current) => ({ ...current, currency: e.target.value }))}>
                {currencies.map((item) => <option key={item} value={item}>{item}</option>)}
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Target date</label>
              <Input type="date" value={savingsForm.targetDate} onChange={(e) => setSavingsForm((current) => ({ ...current, targetDate: e.target.value }))} />
            </div>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setSavingsOpen(false)}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => void submitSavings()}
            disabled={!savingsForm.name.trim() || parseAmountToMinor(savingsForm.target) === null || parseAmountToMinor(savingsForm.saved) === null}
          >
            {editingSavings ? 'Save changes' : 'Create goal'}
          </Button>
        </div>
      </Dialog>

      <Dialog open={categoryOpen} onClose={() => setCategoryOpen(false)} title="New finance category" description="Categories organize both transactions and budgets.">
        <Input
          value={newCategoryName}
          onChange={(e) => setNewCategoryName(e.target.value)}
          placeholder="Category name"
          autoFocus
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addCategory() } }}
        />
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setCategoryOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => void addCategory()} disabled={!newCategoryName.trim()}>Create</Button>
        </div>
      </Dialog>
    </div>
  )
}

function SummaryCard({
  label,
  value,
  detail,
  tone,
  icon,
}: {
  label: string
  value: string
  detail: string
  tone: 'success' | 'danger'
  icon: React.ReactNode
}) {
  return (
    <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">{label}</p>
        <span className={tone === 'success' ? 'text-[var(--success)]' : 'text-[#D89A9A]'}>{icon}</span>
      </div>
      <p className={cn('mt-2 text-[24px] font-semibold tabular-nums', tone === 'success' ? 'text-[var(--text)]' : 'text-[var(--text)]')}>{value}</p>
      <p className="mt-1 text-[11px] text-[var(--text-muted)]">{detail}</p>
    </div>
  )
}

function TransactionRow({
  tx,
  categoryName,
  accountName,
  onEdit,
  onDelete,
}: {
  tx: FinancialTransaction
  categoryName?: string
  accountName?: string
  onEdit: () => void
  onDelete: () => void
}) {
  const minor = transactionMinor(tx)
  return (
    <div className="flex flex-col gap-3 px-4 py-3 hover:bg-[var(--surface)] sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <div className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full sm:mt-0', tx.type === 'income' ? 'bg-[rgba(145,170,150,0.12)] text-[var(--success)]' : 'bg-[rgba(212,106,106,0.1)] text-[#D89A9A]')}>
          {tx.type === 'income' ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] text-[var(--text)]">{tx.note || categoryName || (tx.type === 'income' ? 'Income' : 'Expense')}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-muted)]">
            <span>{formatDateMedium(tx.date)}</span>
            {categoryName ? <span className="min-w-0 truncate">· {categoryName}</span> : null}
            {accountName ? <span className="min-w-0 truncate">· {accountName}</span> : null}
            <span>· {tx.currency}</span>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 pl-11 sm:justify-end sm:pl-0">
        <span className={cn('shrink-0 text-[13px] font-medium tabular-nums', tx.type === 'income' ? 'text-[var(--success)]' : 'text-[var(--text)]')}>
          {tx.type === 'income' ? '+' : '−'}{formatMinor(minor, tx.currency)}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <button onClick={onEdit} className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]" aria-label="Edit transaction"><Pencil size={14} /></button>
          <button onClick={onDelete} className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[rgba(212,106,106,0.08)] hover:text-[#D89A9A]" aria-label="Delete transaction"><Trash2 size={14} /></button>
        </div>
      </div>
    </div>
  )
}
