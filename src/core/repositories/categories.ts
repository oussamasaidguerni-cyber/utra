import { db } from '@/core/database/db'
import { createId } from '@/lib/id'
import { nowISO } from '@/lib/date'
import type { Category } from '@/types'

export const categoriesRepository = {
  async listBySpace(spaceId: string, kind: Category['kind']): Promise<Category[]> {
    const all = await db.categories.where('spaceId').equals(spaceId).toArray()
    return all.filter((c) => c.kind === kind).sort((a, b) => a.name.localeCompare(b.name))
  },
  async create(input: { workspaceId: string; spaceId: string; kind: Category['kind']; name: string; color?: string }): Promise<Category> {
    const now = nowISO()
    const cat: Category = { id: createId(), workspaceId: input.workspaceId, spaceId: input.spaceId, kind: input.kind, name: input.name.trim(), color: input.color, createdAt: now, updatedAt: now }
    await db.categories.add(cat)
    return cat
  },
  async update(id: string, patch: Partial<Pick<Category, 'name' | 'color'>>): Promise<Category> {
    const existing = await db.categories.get(id)
    if (!existing) throw new Error('Category not found')
    const next = { ...existing, ...patch, name: patch.name !== undefined ? patch.name.trim() : existing.name, updatedAt: nowISO() }
    await db.categories.put(next)
    return next
  },
  async remove(id: string): Promise<void> {
    // Safe detach: remove category reference from records without requiring extra indexes.
    const now = nowISO()
    await db.transaction(
      'rw',
      [db.categories, db.tasks, db.projects, db.objectives, db.journalEntries, db.notes, db.bookmarks, db.financialTransactions, db.budgets],
      async () => {
        await db.tasks.filter((t) => t.categoryId === id).modify({ categoryId: undefined, updatedAt: now })
        await db.projects.filter((p) => p.categoryId === id).modify({ categoryId: undefined, updatedAt: now })
        await db.objectives.filter((o) => o.categoryId === id).modify({ categoryId: undefined, updatedAt: now })
        await db.journalEntries.filter((entry) => entry.categoryId === id).modify({ categoryId: undefined, updatedAt: now })
        await db.notes.filter((note) => note.categoryId === id).modify({ categoryId: undefined, updatedAt: now })
        await db.bookmarks.filter((bookmark) => bookmark.categoryId === id).modify({ categoryId: undefined, updatedAt: now })
        await db.financialTransactions.filter((tx) => tx.categoryId === id).modify({ categoryId: undefined, updatedAt: now })
        await db.budgets.filter((budget) => budget.categoryId === id).modify({ categoryId: undefined, updatedAt: now })
        await db.categories.delete(id)
      },
    )
  },
}
