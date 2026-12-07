import { db } from '@/core/database/db'
import { createId } from '@/lib/id'
import { nowISO } from '@/lib/date'
import { DEFAULT_ENABLED_MODULES } from '@/lib/modules'
import type { Space } from '@/types'

export interface CreateSpaceInput {
  workspaceId: string
  name: string
  description?: string
  icon?: string
}

export const spacesRepository = {
  async listByWorkspace(workspaceId: string): Promise<Space[]> {
    const spaces = await db.spaces.where('workspaceId').equals(workspaceId).sortBy('order')
    return spaces.filter((s) => !s.archived)
  },

  async listAllByWorkspace(workspaceId: string): Promise<Space[]> {
    return db.spaces.where('workspaceId').equals(workspaceId).sortBy('order')
  },

  async get(id: string): Promise<Space | undefined> {
    return db.spaces.get(id)
  },

  async create(input: CreateSpaceInput): Promise<Space> {
    const now = nowISO()
    const existing = await db.spaces.where('workspaceId').equals(input.workspaceId).toArray()
    const maxOrder = existing.reduce((m, s) => Math.max(m, s.order), -1)
    const space: Space = {
      id: createId(),
      workspaceId: input.workspaceId,
      name: input.name.trim() || 'Untitled space',
      description: input.description?.trim() || undefined,
      icon: input.icon || 'Circle',
      order: maxOrder + 1,
      archived: false,
      enabledModules: [...DEFAULT_ENABLED_MODULES],
      createdAt: now,
      updatedAt: now,
    }
    await db.spaces.add(space)
    return space
  },

  async update(id: string, patch: Partial<Pick<Space, 'name' | 'description' | 'icon' | 'color' | 'enabledModules' | 'order' | 'archived'>>): Promise<Space> {
    const existing = await db.spaces.get(id)
    if (!existing) throw new Error('Space not found')
    const next: Space = {
      ...existing,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() || existing.name : existing.name,
      description: patch.description !== undefined ? (patch.description.trim() || undefined) : existing.description,
      updatedAt: nowISO(),
    }
    await db.spaces.put(next)
    return next
  },

  async archive(id: string): Promise<void> {
    await this.update(id, { archived: true })
  },
}
