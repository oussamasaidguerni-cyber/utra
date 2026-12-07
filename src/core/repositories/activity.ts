import { db } from '@/core/database/db'
import { createId } from '@/lib/id'
import { nowISO } from '@/lib/date'
import type { ActivityEvent, ActivityEventType } from '@/types'

export interface RecordActivityInput {
  workspaceId: string
  spaceId: string
  type: ActivityEventType
  entityId: string
  entityType: ActivityEvent['entityType']
  meta?: Record<string, string | number | boolean | null>
}

export const activityRepository = {
  async record(input: RecordActivityInput): Promise<ActivityEvent> {
    const event: ActivityEvent = {
      id: createId(),
      workspaceId: input.workspaceId,
      spaceId: input.spaceId,
      type: input.type,
      entityId: input.entityId,
      entityType: input.entityType,
      meta: input.meta,
      createdAt: nowISO(),
    }
    await db.activityEvents.add(event)
    return event
  },

  async listRecent(workspaceId: string, limit = 20): Promise<ActivityEvent[]> {
    const items = await db.activityEvents
      .where('workspaceId')
      .equals(workspaceId)
      .reverse()
      .sortBy('createdAt')
    return items.slice(0, limit)
  },

  async listBySpace(spaceId: string, limit = 50): Promise<ActivityEvent[]> {
    const items = await db.activityEvents.where('spaceId').equals(spaceId).reverse().sortBy('createdAt')
    return items.slice(0, limit)
  },
}
