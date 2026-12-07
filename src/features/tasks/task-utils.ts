import type { Task, TaskStatus, Priority } from '@/types'
import { isBefore, todayISO } from '@/lib/date'

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  done: 'Done',
  archived: 'Archived',
}

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
}

export const STATUS_ORDER: TaskStatus[] = ['todo', 'in_progress', 'done']
export const PRIORITY_ORDER: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 }

export function isOverdue(task: Task): boolean {
  return task.status !== 'done' && task.status !== 'archived' && !!task.dueDate && isBefore(task.dueDate, todayISO())
}

export function matchesQuery(task: Task, q: string): boolean {
  if (!q) return true
  const hay = `${task.title} ${task.description ?? ''} ${(task.tags ?? []).join(' ')}`.toLowerCase()
  return hay.includes(q.toLowerCase())
}
