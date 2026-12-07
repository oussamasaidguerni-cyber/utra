import { db } from '@/core/database/db'
import { createId } from '@/lib/id'
import { nowISO } from '@/lib/date'
import type { CustomFieldDef, CustomFieldType } from '@/types'

export const customFieldsRepository = {
  async list(workspaceId: string, entity: CustomFieldDef['entity']): Promise<CustomFieldDef[]> {
    const all = await db.customFieldDefs.where('workspaceId').equals(workspaceId).toArray()
    return all.filter((d) => d.entity === entity).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name))
  },
  async create(input: { workspaceId: string; entity: CustomFieldDef['entity']; name: string; type: CustomFieldType; options?: string[] }): Promise<CustomFieldDef> {
    const now = nowISO()
    const siblings = await this.list(input.workspaceId, input.entity)
    const def: CustomFieldDef = { id: createId(), workspaceId: input.workspaceId, entity: input.entity, name: input.name.trim(), type: input.type, options: input.options?.filter(Boolean), order: siblings.length, createdAt: now, updatedAt: now }
    await db.customFieldDefs.add(def)
    return def
  },
  async update(id: string, patch: Partial<Pick<CustomFieldDef, 'name' | 'type' | 'options'>>): Promise<CustomFieldDef> {
    const existing = await db.customFieldDefs.get(id)
    if (!existing) throw new Error('Custom field not found')
    const next = { ...existing, ...patch, name: patch.name !== undefined ? patch.name.trim() : existing.name, updatedAt: nowISO() }
    await db.customFieldDefs.put(next)
    return next
  },
  async reorder(workspaceId: string, entity: CustomFieldDef['entity'], id: string, dir: -1 | 1): Promise<void> {
    const list = await this.list(workspaceId, entity)
    const idx = list.findIndex((d) => d.id === id)
    if (idx < 0) return
    const target = idx + dir
    if (target < 0 || target >= list.length) return
    const a = list[idx]; const b = list[target]
    const ao = a.order ?? idx; const bo = b.order ?? target
    await db.customFieldDefs.update(a.id, { order: bo, updatedAt: nowISO() })
    await db.customFieldDefs.update(b.id, { order: ao, updatedAt: nowISO() })
  },

  async remove(id: string): Promise<void> {
    await db.customFieldDefs.delete(id)
    // leave values on records (harmless); they become orphaned but don't break
  },
}
