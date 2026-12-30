import { db } from '@/core/database/db'
import { createId } from '@/lib/id'
import { nowISO } from '@/lib/date'
import type { Objective, ObjectiveStatus } from '@/types'
import { activityRepository } from './activity'

export interface CreateObjectiveInput {
  workspaceId: string
  spaceId: string
  title: string
  description?: string
  status?: ObjectiveStatus
  targetDate?: string
  categoryId?: string
}

export const objectivesRepository = {
  async get(id: string): Promise<Objective | undefined> {
    return db.objectives.get(id)
  },

  async listBySpace(spaceId: string): Promise<Objective[]> {
    return db.objectives.where('spaceId').equals(spaceId).reverse().sortBy('createdAt')
  },

  async listByWorkspace(workspaceId: string): Promise<Objective[]> {
    return db.objectives.where('workspaceId').equals(workspaceId).toArray()
  },

  async create(input: CreateObjectiveInput): Promise<Objective> {
    const now = nowISO()
    const objective: Objective = {
      id: createId(),
      workspaceId: input.workspaceId,
      spaceId: input.spaceId,
      title: input.title.trim(),
      description: input.description?.trim() || undefined,
      status: input.status ?? 'active',
      targetDate: input.targetDate || undefined,
      categoryId: input.categoryId || undefined,
      tags: [],
      progressSource: 'milestones',
      createdAt: now,
      updatedAt: now,
    }
    await db.objectives.add(objective)
    await activityRepository.record({
      workspaceId: objective.workspaceId,
      spaceId: objective.spaceId,
      type: 'objective.created',
      entityId: objective.id,
      entityType: 'objective',
      meta: { title: objective.title },
    })
    return objective
  },

  async update(
    id: string,
    patch: Partial<
      Pick<
        Objective,
        | 'title'
        | 'description'
        | 'status'
        | 'targetDate'
        | 'categoryId'
        | 'tags'
        | 'progressSource'
        | 'progressManual'
        | 'progressHabitWindow'
      >
    >,
  ): Promise<Objective> {
    const existing = await db.objectives.get(id)
    if (!existing) throw new Error('Objective not found')
    const next: Objective = {
      ...existing,
      ...patch,
      title: patch.title !== undefined ? patch.title.trim() || existing.title : existing.title,
      description: patch.description !== undefined ? patch.description.trim() || undefined : existing.description,
      targetDate: patch.targetDate !== undefined ? patch.targetDate || undefined : existing.targetDate,
      categoryId: patch.categoryId !== undefined ? patch.categoryId || undefined : existing.categoryId,
      progressManual:
        patch.progressManual !== undefined
          ? Math.max(0, Math.min(100, Math.round(patch.progressManual)))
          : existing.progressManual,
      updatedAt: nowISO(),
    }
    await db.objectives.put(next)
    const completed = next.status === 'completed' && existing.status !== 'completed'
    await activityRepository.record({
      workspaceId: next.workspaceId,
      spaceId: next.spaceId,
      type: completed ? 'objective.completed' : 'objective.updated',
      entityId: next.id,
      entityType: 'objective',
      meta: { title: next.title },
    })
    return next
  },

  async remove(id: string): Promise<void> {
    const now = nowISO()
    await db.transaction('rw', [db.objectives, db.tasks, db.projects, db.habits, db.milestones], async () => {
      await db.tasks.where('objectiveId').equals(id).modify({ objectiveId: undefined, updatedAt: now })
      await db.projects.where('objectiveId').equals(id).modify({ objectiveId: undefined, updatedAt: now })
      await db.habits.where('objectiveId').equals(id).modify({ objectiveId: undefined, updatedAt: now })
      await db.milestones.where('objectiveId').equals(id).delete()
      await db.objectives.delete(id)
    })
  },
}
