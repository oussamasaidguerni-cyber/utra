import { db } from '@/core/database/db'
import { createId } from '@/lib/id'
import { nowISO } from '@/lib/date'
import type { Bookmark, Note } from '@/types'
import { activityRepository } from './activity'

export interface CreateNoteInput {
  workspaceId: string
  spaceId: string
  title: string
  content?: string
  tags?: string[]
  categoryId?: string
  taskId?: string
  projectId?: string
  objectiveId?: string
}

type NotePatch = Partial<Pick<Note, 'title' | 'content' | 'tags' | 'categoryId' | 'taskId' | 'projectId' | 'objectiveId'>>

export interface CreateBookmarkInput {
  workspaceId: string
  spaceId: string
  title: string
  url: string
  description?: string
  tags?: string[]
  categoryId?: string
  taskId?: string
  projectId?: string
  objectiveId?: string
}

type BookmarkPatch = Partial<
  Pick<Bookmark, 'title' | 'url' | 'description' | 'tags' | 'categoryId' | 'taskId' | 'projectId' | 'objectiveId'>
>

export const notesRepository = {
  async get(id: string): Promise<Note | undefined> {
    return db.notes.get(id)
  },

  async listBySpace(spaceId: string): Promise<Note[]> {
    return db.notes.where('spaceId').equals(spaceId).reverse().sortBy('updatedAt')
  },

  async create(input: CreateNoteInput): Promise<Note> {
    const now = nowISO()
    const note: Note = {
      id: createId(),
      workspaceId: input.workspaceId,
      spaceId: input.spaceId,
      title: input.title.trim(),
      content: input.content ?? '',
      tags: input.tags ?? [],
      categoryId: input.categoryId || undefined,
      taskId: input.taskId || undefined,
      projectId: input.projectId || undefined,
      objectiveId: input.objectiveId || undefined,
      createdAt: now,
      updatedAt: now,
    }
    await db.notes.add(note)
    await activityRepository.record({
      workspaceId: note.workspaceId,
      spaceId: note.spaceId,
      type: 'note.created',
      entityId: note.id,
      entityType: 'note',
      meta: { title: note.title },
    })
    return note
  },

  async update(id: string, patch: NotePatch): Promise<Note> {
    const existing = await db.notes.get(id)
    if (!existing) throw new Error('Note not found')
    const next: Note = {
      ...existing,
      ...patch,
      title: patch.title !== undefined ? patch.title.trim() || existing.title : existing.title,
      content: patch.content !== undefined ? patch.content : existing.content,
      categoryId: patch.categoryId !== undefined ? patch.categoryId || undefined : existing.categoryId,
      taskId: patch.taskId !== undefined ? patch.taskId || undefined : existing.taskId,
      projectId: patch.projectId !== undefined ? patch.projectId || undefined : existing.projectId,
      objectiveId: patch.objectiveId !== undefined ? patch.objectiveId || undefined : existing.objectiveId,
      updatedAt: nowISO(),
    }
    await db.notes.put(next)
    await this.recordUpdated(next)
    return next
  },

  async recordUpdated(note: Note): Promise<void> {
    const recent = await db.activityEvents
      .where('entityId')
      .equals(note.id)
      .filter((event) => event.type === 'note.updated')
      .reverse()
      .sortBy('createdAt')
    const last = recent[0]
    if (last && Date.now() - new Date(last.createdAt).getTime() < 5 * 60 * 1000) return
    await activityRepository.record({
      workspaceId: note.workspaceId,
      spaceId: note.spaceId,
      type: 'note.updated',
      entityId: note.id,
      entityType: 'note',
      meta: { title: note.title },
    })
  },

  async remove(id: string): Promise<void> {
    await db.notes.delete(id)
  },
}

export const bookmarksRepository = {
  async get(id: string): Promise<Bookmark | undefined> {
    return db.bookmarks.get(id)
  },

  async listBySpace(spaceId: string): Promise<Bookmark[]> {
    return db.bookmarks.where('spaceId').equals(spaceId).reverse().sortBy('updatedAt')
  },

  async create(input: CreateBookmarkInput): Promise<Bookmark> {
    const now = nowISO()
    const bookmark: Bookmark = {
      id: createId(),
      workspaceId: input.workspaceId,
      spaceId: input.spaceId,
      title: input.title.trim(),
      url: input.url.trim(),
      description: input.description?.trim() || undefined,
      tags: input.tags ?? [],
      categoryId: input.categoryId || undefined,
      taskId: input.taskId || undefined,
      projectId: input.projectId || undefined,
      objectiveId: input.objectiveId || undefined,
      createdAt: now,
      updatedAt: now,
    }
    await db.bookmarks.add(bookmark)
    await activityRepository.record({
      workspaceId: bookmark.workspaceId,
      spaceId: bookmark.spaceId,
      type: 'bookmark.created',
      entityId: bookmark.id,
      entityType: 'bookmark',
      meta: { title: bookmark.title, url: bookmark.url },
    })
    return bookmark
  },

  async update(id: string, patch: BookmarkPatch): Promise<Bookmark> {
    const existing = await db.bookmarks.get(id)
    if (!existing) throw new Error('Bookmark not found')
    const next: Bookmark = {
      ...existing,
      ...patch,
      title: patch.title !== undefined ? patch.title.trim() || existing.title : existing.title,
      url: patch.url !== undefined ? patch.url.trim() || existing.url : existing.url,
      description: patch.description !== undefined ? patch.description.trim() || undefined : existing.description,
      categoryId: patch.categoryId !== undefined ? patch.categoryId || undefined : existing.categoryId,
      taskId: patch.taskId !== undefined ? patch.taskId || undefined : existing.taskId,
      projectId: patch.projectId !== undefined ? patch.projectId || undefined : existing.projectId,
      objectiveId: patch.objectiveId !== undefined ? patch.objectiveId || undefined : existing.objectiveId,
      updatedAt: nowISO(),
    }
    await db.bookmarks.put(next)
    return next
  },

  async remove(id: string): Promise<void> {
    await db.bookmarks.delete(id)
  },
}
