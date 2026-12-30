import { db } from '@/core/database/db'
import { createId } from '@/lib/id'
import { nowISO } from '@/lib/date'
import type { Project, ProjectStatus } from '@/types'
import { activityRepository } from './activity'

export interface CreateProjectInput {
  workspaceId: string
  spaceId: string
  name: string
  description?: string
  status?: ProjectStatus
  targetDate?: string
  objectiveId?: string
}

export const projectsRepository = {
  async get(id: string): Promise<Project | undefined> {
    return db.projects.get(id)
  },

  async listBySpace(spaceId: string): Promise<Project[]> {
    return db.projects.where('spaceId').equals(spaceId).reverse().sortBy('createdAt')
  },

  async listByWorkspace(workspaceId: string): Promise<Project[]> {
    return db.projects.where('workspaceId').equals(workspaceId).reverse().sortBy('createdAt')
  },

  async listByObjective(objectiveId: string): Promise<Project[]> {
    return db.projects.where('objectiveId').equals(objectiveId).toArray()
  },

  async create(input: CreateProjectInput): Promise<Project> {
    const now = nowISO()
    const project: Project = {
      id: createId(),
      workspaceId: input.workspaceId,
      spaceId: input.spaceId,
      objectiveId: input.objectiveId,
      name: input.name.trim(),
      description: input.description?.trim() || undefined,
      status: input.status ?? 'active',
      targetDate: input.targetDate,
      tags: [],
      customFields: {},
      createdAt: now,
      updatedAt: now,
    }
    await db.projects.add(project)
    await activityRepository.record({
      workspaceId: project.workspaceId,
      spaceId: project.spaceId,
      type: 'project.created',
      entityId: project.id,
      entityType: 'project',
      meta: { name: project.name },
    })
    return project
  },

  async update(id: string, patch: Partial<Pick<Project, 'name' | 'description' | 'status' | 'startDate' | 'targetDate' | 'progressManual' | 'categoryId' | 'tags' | 'objectiveId'>>): Promise<Project> {
    const existing = await db.projects.get(id)
    if (!existing) throw new Error('Project not found')
    const next: Project = {
      ...existing,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() : existing.name,
      description: patch.description !== undefined ? (patch.description.trim() || undefined) : existing.description,
      objectiveId: patch.objectiveId !== undefined ? (patch.objectiveId || undefined) : existing.objectiveId,
      updatedAt: nowISO(),
    }
    await db.projects.put(next)
    await activityRepository.record({
      workspaceId: next.workspaceId,
      spaceId: next.spaceId,
      type: next.status === 'completed' && existing.status !== 'completed' ? 'project.completed' : 'project.updated',
      entityId: next.id,
      entityType: 'project',
      meta: { name: next.name },
    })
    return next
  },

  async remove(id: string): Promise<void> {
    const now = nowISO()
    await db.transaction('rw', [db.projects, db.tasks, db.milestones], async () => {
      await db.tasks.where('projectId').equals(id).modify({ projectId: undefined, updatedAt: now })
      await db.milestones.where('projectId').equals(id).delete()
      await db.projects.delete(id)
    })
  },
}
