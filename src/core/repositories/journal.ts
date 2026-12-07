import { db } from '@/core/database/db'
import { createId } from '@/lib/id'
import { nowISO } from '@/lib/date'
import type { JournalEntry } from '@/types'
import { activityRepository } from './activity'

export interface CreateJournalInput {
  workspaceId: string
  spaceId: string
  date: string
  title?: string
  content?: string
  mood?: number
  kind?: 'daily' | 'freeform'
  categoryId?: string
  tags?: string[]
  taskId?: string
  projectId?: string
  objectiveId?: string
}

type JournalPatch = Partial<
  Pick<
    JournalEntry,
    'date' | 'title' | 'content' | 'mood' | 'kind' | 'categoryId' | 'tags' | 'taskId' | 'projectId' | 'objectiveId'
  >
>

export const journalRepository = {
  async get(id: string): Promise<JournalEntry | undefined> {
    return db.journalEntries.get(id)
  },

  async listBySpace(spaceId: string): Promise<JournalEntry[]> {
    const items = await db.journalEntries.where('spaceId').equals(spaceId).toArray()
    return items.sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt))
  },

  async listByWorkspace(workspaceId: string): Promise<JournalEntry[]> {
    const items = await db.journalEntries.where('workspaceId').equals(workspaceId).toArray()
    return items.sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt))
  },

  async create(input: CreateJournalInput): Promise<JournalEntry> {
    const now = nowISO()
    const entry: JournalEntry = {
      id: createId(),
      workspaceId: input.workspaceId,
      spaceId: input.spaceId,
      date: input.date,
      title: input.title?.trim() || undefined,
      content: input.content ?? '',
      mood: input.mood,
      kind: input.kind ?? 'freeform',
      categoryId: input.categoryId || undefined,
      tags: input.tags ?? [],
      taskId: input.taskId || undefined,
      projectId: input.projectId || undefined,
      objectiveId: input.objectiveId || undefined,
      createdAt: now,
      updatedAt: now,
    }
    await db.journalEntries.add(entry)
    await activityRepository.record({
      workspaceId: entry.workspaceId,
      spaceId: entry.spaceId,
      type: 'journal.created',
      entityId: entry.id,
      entityType: 'journal',
      meta: { title: entry.title ?? '', date: entry.date },
    })
    return entry
  },

  async update(id: string, patch: JournalPatch): Promise<JournalEntry> {
    const existing = await db.journalEntries.get(id)
    if (!existing) throw new Error('Journal entry not found')
    const next: JournalEntry = {
      ...existing,
      ...patch,
      title: patch.title !== undefined ? patch.title.trim() || undefined : existing.title,
      content: patch.content !== undefined ? patch.content : existing.content,
      categoryId: patch.categoryId !== undefined ? patch.categoryId || undefined : existing.categoryId,
      taskId: patch.taskId !== undefined ? patch.taskId || undefined : existing.taskId,
      projectId: patch.projectId !== undefined ? patch.projectId || undefined : existing.projectId,
      objectiveId: patch.objectiveId !== undefined ? patch.objectiveId || undefined : existing.objectiveId,
      updatedAt: nowISO(),
    }
    await db.journalEntries.put(next)
    await this.recordUpdated(next)
    return next
  },

  /** Record at most one update event per entry every five minutes to keep history meaningful. */
  async recordUpdated(entry: JournalEntry): Promise<void> {
    const recent = await db.activityEvents
      .where('entityId')
      .equals(entry.id)
      .filter((event) => event.type === 'journal.updated')
      .reverse()
      .sortBy('createdAt')
    const last = recent[0]
    if (last && Date.now() - new Date(last.createdAt).getTime() < 5 * 60 * 1000) return
    await activityRepository.record({
      workspaceId: entry.workspaceId,
      spaceId: entry.spaceId,
      type: 'journal.updated',
      entityId: entry.id,
      entityType: 'journal',
      meta: { title: entry.title ?? '', date: entry.date },
    })
  },

  async remove(id: string): Promise<void> {
    await db.journalEntries.delete(id)
  },
}
