import { db } from '@/core/database/db'
import { createId } from '@/lib/id'
import { nowISO } from '@/lib/date'
import type { Milestone } from '@/types'

export const milestonesRepository = {
  async listByObjective(objectiveId: string): Promise<Milestone[]> {
    const items = await db.milestones.where('objectiveId').equals(objectiveId).toArray()
    return items.sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt))
  },

  async listByProject(projectId: string): Promise<Milestone[]> {
    const items = await db.milestones.where('projectId').equals(projectId).toArray()
    return items.sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt))
  },

  async create(input: { objectiveId?: string; projectId?: string; title: string; dueDate?: string }): Promise<Milestone> {
    const now = nowISO()
    const siblings = input.objectiveId
      ? await db.milestones.where('objectiveId').equals(input.objectiveId).toArray()
      : input.projectId
        ? await db.milestones.where('projectId').equals(input.projectId).toArray()
        : []
    const ms: Milestone = {
      id: createId(),
      objectiveId: input.objectiveId,
      projectId: input.projectId,
      title: input.title.trim(),
      done: false,
      dueDate: input.dueDate || undefined,
      order: siblings.length,
      createdAt: now,
      updatedAt: now,
    }
    await db.milestones.add(ms)
    return ms
  },

  async toggle(id: string): Promise<Milestone> {
    const m = await db.milestones.get(id)
    if (!m) throw new Error('Milestone not found')
    const now = nowISO()
    const next: Milestone = { ...m, done: !m.done, completedAt: !m.done ? now : undefined, updatedAt: now }
    await db.milestones.put(next)
    return next
  },

  async update(id: string, patch: Partial<Pick<Milestone, 'title' | 'dueDate' | 'done'>>): Promise<Milestone> {
    const m = await db.milestones.get(id)
    if (!m) throw new Error('Milestone not found')
    const next: Milestone = { ...m, ...patch, title: patch.title !== undefined ? patch.title.trim() : m.title, updatedAt: nowISO() }
    if (patch.done !== undefined) next.completedAt = patch.done ? nowISO() : undefined
    await db.milestones.put(next)
    return next
  },

  async remove(id: string): Promise<void> {
    await db.milestones.delete(id)
  },
}
