import Dexie, { type Table } from 'dexie'
import type {
  Workspace,
  Space,
  Category,
  Tag,
  CustomFieldDef,
  Task,
  Project,
  Habit,
  HabitEntry,
  Objective,
  Milestone,
  JournalEntry,
  Note,
  Bookmark,
  FinancialTransaction,
  Budget,
  Account,
  SavingsGoal,
  ActivityEvent,
  Dashboard,
  AppSettings,
} from '@/types'

export class UtraDatabase extends Dexie {
  workspaces!: Table<Workspace, string>
  spaces!: Table<Space, string>
  categories!: Table<Category, string>
  tags!: Table<Tag, string>
  customFieldDefs!: Table<CustomFieldDef, string>
  tasks!: Table<Task, string>
  projects!: Table<Project, string>
  habits!: Table<Habit, string>
  habitEntries!: Table<HabitEntry, string>
  objectives!: Table<Objective, string>
  milestones!: Table<Milestone, string>
  journalEntries!: Table<JournalEntry, string>
  notes!: Table<Note, string>
  bookmarks!: Table<Bookmark, string>
  financialTransactions!: Table<FinancialTransaction, string>
  budgets!: Table<Budget, string>
  accounts!: Table<Account, string>
  savingsGoals!: Table<SavingsGoal, string>
  activityEvents!: Table<ActivityEvent, string>
  dashboards!: Table<Dashboard, string>
  settings!: Table<AppSettings, string>

  constructor() {
    super('utra')

    this.version(1).stores({
      workspaces: 'id, name, createdAt',
      spaces: 'id, workspaceId, name, order, archived, [workspaceId+order]',
      categories: 'id, workspaceId, spaceId, kind, name',
      tags: 'id, workspaceId, name',
      customFieldDefs: 'id, workspaceId, entity',
      tasks: 'id, workspaceId, spaceId, projectId, objectiveId, parentTaskId, status, priority, dueDate, createdAt, [spaceId+status], [projectId+status]',
      projects: 'id, workspaceId, spaceId, status, targetDate, createdAt, [spaceId+status]',
      habits: 'id, workspaceId, spaceId, archived, createdAt, [spaceId+archived]',
      habitEntries: 'id, habitId, date, [habitId+date], createdAt',
      objectives: 'id, workspaceId, spaceId, status, targetDate, createdAt, [spaceId+status]',
      milestones: 'id, objectiveId, done, order, [objectiveId+order]',
      journalEntries: 'id, workspaceId, spaceId, date, createdAt, [spaceId+date]',
      notes: 'id, workspaceId, spaceId, projectId, objectiveId, createdAt',
      bookmarks: 'id, workspaceId, spaceId, createdAt',
      financialTransactions: 'id, workspaceId, spaceId, type, date, categoryId, [spaceId+date]',
      budgets: 'id, workspaceId, spaceId, period',
      activityEvents: 'id, workspaceId, spaceId, type, entityId, entityType, createdAt, [spaceId+createdAt]',
      dashboards: 'id, workspaceId, spaceId, isDefault',
      settings: 'id',
    })

    // v2: milestones can belong to projects as well as objectives
    this.version(2).stores({
      milestones: 'id, objectiveId, projectId, done, order, [objectiveId+order], [projectId+order]'
    })

    // v3: link projects and habits to objectives
    this.version(3).stores({
      projects: 'id, workspaceId, spaceId, objectiveId, status, targetDate, createdAt, [spaceId+status]',
      habits: 'id, workspaceId, spaceId, objectiveId, archived, createdAt, [spaceId+archived]'
    })

    // v4: finance accounts and savings goals. Money also gains precise minor-unit fields,
    // backfilled from legacy decimal amounts so existing values remain correct.
    this.version(4).stores({
      accounts: 'id, workspaceId, spaceId, type, archived, [spaceId+archived]',
      savingsGoals: 'id, workspaceId, spaceId, archived, [spaceId+archived]',
    }).upgrade(async (tx) => {
      await tx.table('financialTransactions').toCollection().modify((txn: any) => {
        if (txn.amountMinor === undefined && typeof txn.amount === 'number') {
          txn.amountMinor = Math.round(txn.amount * 100)
        }
      })
      await tx.table('budgets').toCollection().modify((budget: any) => {
        if (budget.limitMinor === undefined && typeof budget.limit === 'number') {
          budget.limitMinor = Math.round(budget.limit * 100)
        }
      })
    })
  }
}

export const db = new UtraDatabase()
