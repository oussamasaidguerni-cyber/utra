export type ID = string
export type ISODate = string // YYYY-MM-DD
export type ISODateTime = string // ISO string

export type ModuleId =
  | 'overview'
  | 'tasks'
  | 'projects'
  | 'habits'
  | 'objectives'
  | 'journal'
  | 'insights'
  | 'finance'
  | 'knowledge'

export type Priority = 'low' | 'medium' | 'high' | 'urgent'
export type TaskStatus = 'todo' | 'in_progress' | 'done' | 'archived'
export type ProjectStatus = 'active' | 'paused' | 'completed' | 'archived'
export type ObjectiveStatus = 'active' | 'paused' | 'completed' | 'archived'
export type HabitType = 'binary' | 'numeric' | 'duration'

export interface Workspace {
  id: ID
  name: string
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface Space {
  id: ID
  workspaceId: ID
  name: string
  description?: string
  icon: string // lucide icon name
  color?: string
  order: number
  archived: boolean
  enabledModules: ModuleId[]
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface Category {
  id: ID
  workspaceId: ID
  spaceId?: ID
  name: string
  color?: string
  kind: 'task' | 'project' | 'objective' | 'journal' | 'finance' | 'note' | 'generic'
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface Tag {
  id: ID
  workspaceId: ID
  name: string
  color?: string
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export type CustomFieldType = 'text' | 'number' | 'date' | 'select' | 'boolean'

export interface CustomFieldDef {
  id: ID
  workspaceId: ID
  entity: 'task' | 'project' | 'habit' | 'objective'
  name: string
  type: CustomFieldType
  options?: string[]
  order?: number
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface TaskRecurrence {
  kind: 'daily' | 'weekly' | 'monthly' | 'custom'
  interval?: number // for custom/days count
}

export interface Task {
  id: ID
  workspaceId: ID
  spaceId: ID
  projectId?: ID
  objectiveId?: ID
  parentTaskId?: ID
  title: string
  description?: string
  status: TaskStatus
  priority: Priority
  dueDate?: ISODate
  startDate?: ISODate
  completedAt?: ISODateTime
  categoryId?: ID
  tags: ID[]
  customFields: Record<string, string | number | boolean | null>
  recurrence?: TaskRecurrence
  order: number
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface Project {
  id: ID
  workspaceId: ID
  spaceId: ID
  objectiveId?: ID
  name: string
  description?: string
  status: ProjectStatus
  startDate?: ISODate
  targetDate?: ISODate
  progressManual?: number // 0-100, used when no tasks
  categoryId?: ID
  tags: ID[]
  customFields: Record<string, string | number | boolean | null>
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface HabitSchedule {
  kind: 'daily' | 'weekly' | 'custom'
  days?: number[] // 0=Sun..6=Sat for weekly/custom
}

export interface HabitScheduleVersion {
  schedule: HabitSchedule
  effectiveDate: ISODate // YYYY-MM-DD, schedule applies from this date onward until next version
}

export interface Habit {
  id: ID
  workspaceId: ID
  spaceId: ID
  objectiveId?: ID
  name: string
  description?: string
  type: HabitType
  target?: number // for numeric/duration (e.g. 30 pages, 30 minutes). For binary, 1.
  unit?: string // "pages", "min", "times"
  schedule: HabitSchedule // current schedule (convenience)
  scheduleVersions?: HabitScheduleVersion[] // historical schedule versions; used for historical calculations
  color?: string
  archived: boolean
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface HabitEntry {
  id: ID
  habitId: ID
  date: ISODate
  value: number // binary: 1/0, numeric: amount, duration: minutes
  note?: string
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export type ObjectiveProgressSource = 'manual' | 'milestones' | 'tasks' | 'projects' | 'habits'

export interface Objective {
  id: ID
  workspaceId: ID
  spaceId: ID
  title: string
  description?: string
  status: ObjectiveStatus
  targetDate?: ISODate
  categoryId?: ID
  tags: ID[]
  progressSource?: ObjectiveProgressSource
  progressManual?: number // 0-100, used when progressSource === 'manual'
  progressHabitWindow?: number // days used for habit-derived progress (default 30)
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface Milestone {
  id: ID
  objectiveId?: ID
  projectId?: ID
  title: string
  done: boolean
  dueDate?: ISODate
  completedAt?: ISODateTime
  order: number
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface JournalEntry {
  id: ID
  workspaceId: ID
  spaceId: ID
  date: ISODate
  title?: string
  content: string
  mood?: number // 1-5
  kind?: 'daily' | 'freeform'
  categoryId?: ID
  tags: ID[]
  taskId?: ID
  projectId?: ID
  objectiveId?: ID
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface Note {
  id: ID
  workspaceId: ID
  spaceId: ID
  title: string
  content: string
  tags: ID[]
  categoryId?: ID
  taskId?: ID
  projectId?: ID
  objectiveId?: ID
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface Bookmark {
  id: ID
  workspaceId: ID
  spaceId: ID
  title: string
  url: string
  description?: string
  tags: ID[]
  categoryId?: ID
  taskId?: ID
  projectId?: ID
  objectiveId?: ID
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface FinancialTransaction {
  id: ID
  workspaceId: ID
  spaceId: ID
  type: 'income' | 'expense'
  amount: number // legacy decimal amount, retained for backward compatibility
  amountMinor?: number // precise integer amount in minor units (cents)
  currency: string
  accountId?: ID
  categoryId?: ID
  date: ISODate
  note?: string
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface Budget {
  id: ID
  workspaceId: ID
  spaceId: ID
  name: string
  categoryId?: ID
  limit: number // legacy decimal limit
  limitMinor?: number // precise integer limit in minor units
  currency: string
  period: 'monthly' | 'weekly' | 'yearly'
  archived?: boolean
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export type AccountType = 'cash' | 'bank' | 'card' | 'savings' | 'other'

export interface Account {
  id: ID
  workspaceId: ID
  spaceId: ID
  name: string
  type: AccountType
  currency: string
  openingBalanceMinor: number // integer minor units
  archived: boolean
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface SavingsGoal {
  id: ID
  workspaceId: ID
  spaceId: ID
  name: string
  targetMinor: number
  savedMinor: number
  currency: string
  targetDate?: ISODate
  archived: boolean
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export type ActivityEventType =
  | 'task.created'
  | 'task.completed'
  | 'task.reopened'
  | 'task.updated'
  | 'project.created'
  | 'project.updated'
  | 'project.completed'
  | 'habit.recorded'
  | 'objective.created'
  | 'objective.updated'
  | 'objective.completed'
  | 'objective.milestone_completed'
  | 'journal.created'
  | 'journal.updated'
  | 'note.created'
  | 'note.updated'
  | 'bookmark.created'
  | 'finance.transaction_recorded'
  | 'finance.transaction_updated'
  | 'finance.budget_updated'
  | 'finance.savings_updated'

export interface ActivityEvent {
  id: ID
  workspaceId: ID
  spaceId: ID
  type: ActivityEventType
  entityId: ID
  entityType: 'task' | 'project' | 'habit' | 'objective' | 'journal' | 'note' | 'bookmark' | 'transaction' | 'account'
  meta?: Record<string, string | number | boolean | null>
  createdAt: ISODateTime
}

/* Dashboard / Widgets */

export interface WidgetInstance {
  id: ID
  widgetType: string
  title?: string
  settings: Record<string, unknown>
  layout: { x: number; y: number; w: number; h: number }
}

export interface Dashboard {
  id: ID
  workspaceId: ID
  spaceId?: ID // null/undefined = global overview
  name: string
  isDefault: boolean
  widgets: WidgetInstance[]
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface AppSettings {
  id: 'app'
  activeWorkspaceId: ID
  activeSpaceId: ID | null
  theme: 'dark' | 'light'
  accent?: string
  density?: 'compact' | 'comfortable' | 'spacious'
  radius?: 'sharp' | 'soft' | 'rounded'
  fontScale?: number
  sidebarCollapsed: boolean
  sidebarOrder: ModuleId[]
  enabledModules: ModuleId[] // global module visibility
  dashboardId: ID | null
  currency: string
  weekStartsOn: 0 | 1
  reducedMotion: 'system' | 'reduce' | 'full'
  onboardingDismissed?: boolean
  updatedAt: ISODateTime
}
