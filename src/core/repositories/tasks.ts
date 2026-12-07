import { db } from '@/core/database/db'
import { createId } from '@/lib/id'
import { nowISO } from '@/lib/date'
import type { Task, TaskStatus, Priority, TaskRecurrence } from '@/types'
import { addDays, todayISO } from '@/lib/date'
import { activityRepository } from './activity'

export interface CreateTaskInput {
  workspaceId: string
  spaceId: string
  title: string
  description?: string
  status?: TaskStatus
  priority?: Priority
  dueDate?: string
  startDate?: string
  projectId?: string
  objectiveId?: string
  parentTaskId?: string
  categoryId?: string
  tags?: string[]
  recurrence?: TaskRecurrence
}

export interface TaskPatch extends Partial<Pick<Task, 'title' | 'description' | 'status' | 'priority' | 'dueDate' | 'startDate' | 'projectId' | 'objectiveId' | 'categoryId' | 'tags' | 'customFields' | 'order' | 'parentTaskId' | 'recurrence'>> {}

function nextDueDate(task: Task): string | undefined {
  if (!task.recurrence) return undefined
  const base = task.dueDate || todayISO()
  if (task.recurrence.kind === 'daily') return addDays(base, 1)
  if (task.recurrence.kind === 'weekly') return addDays(base, 7)
  if (task.recurrence.kind === 'monthly') {
    const d = new Date(`${base}T00:00:00`)
    d.setMonth(d.getMonth() + 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
  }
  if (task.recurrence.kind === 'custom') return addDays(base, Math.max(1, task.recurrence.interval ?? 1))
  return undefined
}

export const tasksRepository = {
  async listBySpace(spaceId: string): Promise<Task[]> {
    return db.tasks.where('spaceId').equals(spaceId).reverse().sortBy('createdAt')
  },

  async listByWorkspace(workspaceId: string): Promise<Task[]> {
    return db.tasks.where('workspaceId').equals(workspaceId).reverse().sortBy('createdAt')
  },

  async listByProject(projectId: string): Promise<Task[]> {
    return db.tasks.where('projectId').equals(projectId).reverse().sortBy('createdAt')
  },

  async listSubtasks(parentTaskId: string): Promise<Task[]> {
    const items = await db.tasks.where('parentTaskId').equals(parentTaskId).toArray()
    return items.sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt))
  },

  async get(id: string): Promise<Task | undefined> {
    return db.tasks.get(id)
  },

  async create(input: CreateTaskInput): Promise<Task> {
    const now = nowISO()
    const task: Task = {
      id: createId(),
      workspaceId: input.workspaceId,
      spaceId: input.spaceId,
      projectId: input.projectId,
      objectiveId: input.objectiveId,
      parentTaskId: input.parentTaskId,
      title: input.title.trim(),
      description: input.description?.trim() || undefined,
      status: input.status ?? 'todo',
      priority: input.priority ?? 'medium',
      dueDate: input.dueDate || undefined,
      startDate: input.startDate || undefined,
      categoryId: input.categoryId,
      tags: input.tags ?? [],
      customFields: {},
      recurrence: input.recurrence,
      order: Date.now(),
      createdAt: now,
      updatedAt: now,
    }
    await db.tasks.add(task)
    if (!task.parentTaskId) {
      await activityRepository.record({
        workspaceId: task.workspaceId,
        spaceId: task.spaceId,
        type: 'task.created',
        entityId: task.id,
        entityType: 'task',
        meta: { title: task.title },
      })
    }
    return task
  },

  async update(id: string, patch: TaskPatch): Promise<Task> {
    const existing = await db.tasks.get(id)
    if (!existing) throw new Error('Task not found')
    const now = nowISO()
    const next: Task = {
      ...existing,
      ...patch,
      title: patch.title !== undefined ? patch.title.trim() : existing.title,
      description: patch.description !== undefined ? (patch.description.trim() || undefined) : existing.description,
      dueDate: patch.dueDate !== undefined ? (patch.dueDate || undefined) : existing.dueDate,
      startDate: patch.startDate !== undefined ? (patch.startDate || undefined) : existing.startDate,
      projectId: patch.projectId !== undefined ? (patch.projectId || undefined) : existing.projectId,
      objectiveId: patch.objectiveId !== undefined ? (patch.objectiveId || undefined) : existing.objectiveId,
      categoryId: patch.categoryId !== undefined ? (patch.categoryId || undefined) : existing.categoryId,
      updatedAt: now,
    }

    const wasDone = existing.status === 'done'
    const isDone = next.status === 'done'
    if (!wasDone && isDone) next.completedAt = now
    if (wasDone && !isDone) next.completedAt = undefined

    await db.tasks.put(next)

    // Recurrence: create next occurrence once when a recurring task is completed.
    if (!wasDone && isDone && existing.recurrence) {
      const due = nextDueDate(next)
      if (due) {
        const nextOccurrence: Task = {
          ...next,
          id: createId(),
          status: 'todo',
          dueDate: due,
          startDate: undefined,
          completedAt: undefined,
          recurrence: existing.recurrence,
          order: Date.now(),
          createdAt: now,
          updatedAt: now,
        }
        await db.tasks.add(nextOccurrence)
      }
    }

    if (!existing.parentTaskId) {
      if (!wasDone && isDone) {
        await activityRepository.record({
          workspaceId: next.workspaceId,
          spaceId: next.spaceId,
          type: 'task.completed',
          entityId: next.id,
          entityType: 'task',
          meta: { title: next.title },
        })
      } else if (wasDone && !isDone) {
        await activityRepository.record({
          workspaceId: next.workspaceId,
          spaceId: next.spaceId,
          type: 'task.reopened',
          entityId: next.id,
          entityType: 'task',
          meta: { title: next.title },
        })
      } else {
        await activityRepository.record({
          workspaceId: next.workspaceId,
          spaceId: next.spaceId,
          type: 'task.updated',
          entityId: next.id,
          entityType: 'task',
          meta: { title: next.title },
        })
      }
    }

    return next
  },

  async toggleDone(id: string): Promise<Task> {
    const task = await db.tasks.get(id)
    if (!task) throw new Error('Task not found')
    return this.update(id, { status: task.status === 'done' ? 'todo' : 'done' })
  },

  async remove(id: string): Promise<void> {
    await db.transaction('rw', db.tasks, async () => {
      const subtasks = await db.tasks.where('parentTaskId').equals(id).toArray()
      if (subtasks.length > 0) {
        await db.tasks.bulkDelete(subtasks.map((t) => t.id))
      }
      await db.tasks.delete(id)
    })
  },

  async bulkUpdate(ids: string[], patch: TaskPatch): Promise<void> {
    await db.transaction('rw', [db.tasks, db.activityEvents], async () => {
      for (const id of ids) {
        const existing = await db.tasks.get(id)
        if (!existing) continue
        const now = nowISO()
        const next: Task = {
          ...existing,
          ...patch,
          title: patch.title !== undefined ? patch.title.trim() : existing.title,
          description: patch.description !== undefined ? (patch.description.trim() || undefined) : existing.description,
          dueDate: patch.dueDate !== undefined ? (patch.dueDate || undefined) : existing.dueDate,
          startDate: patch.startDate !== undefined ? (patch.startDate || undefined) : existing.startDate,
          projectId: patch.projectId !== undefined ? (patch.projectId || undefined) : existing.projectId,
          objectiveId: patch.objectiveId !== undefined ? (patch.objectiveId || undefined) : existing.objectiveId,
          categoryId: patch.categoryId !== undefined ? (patch.categoryId || undefined) : existing.categoryId,
          updatedAt: now,
        }
        const wasDone = existing.status === 'done'
        const isDone = next.status === 'done'
        if (!wasDone && isDone) next.completedAt = now
        if (wasDone && !isDone) next.completedAt = undefined
        await db.tasks.put(next)
      }
    })
  },

  async bulkRemove(ids: string[]): Promise<void> {
    await db.transaction('rw', db.tasks, async () => {
      for (const id of ids) {
        const subtasks = await db.tasks.where('parentTaskId').equals(id).toArray()
        if (subtasks.length > 0) await db.tasks.bulkDelete(subtasks.map((t) => t.id))
        await db.tasks.delete(id)
      }
    })
  },
}
