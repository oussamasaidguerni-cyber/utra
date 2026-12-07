import { db } from '@/core/database/db'
import { createId } from '@/lib/id'
import { nowISO } from '@/lib/date'
import type { Dashboard, WidgetInstance } from '@/types'

export const dashboardsRepository = {
  async get(id: string): Promise<Dashboard | undefined> {
    return db.dashboards.get(id)
  },

  async getDefault(workspaceId: string): Promise<Dashboard | undefined> {
    return db.dashboards
      .where('workspaceId')
      .equals(workspaceId)
      .filter((d) => d.isDefault && !d.spaceId)
      .first()
  },

  async listByWorkspace(workspaceId: string): Promise<Dashboard[]> {
    return db.dashboards.where('workspaceId').equals(workspaceId).toArray()
  },

  async updateWidgets(id: string, widgets: WidgetInstance[]): Promise<Dashboard> {
    const existing = await db.dashboards.get(id)
    if (!existing) throw new Error('Dashboard not found')
    const next: Dashboard = { ...existing, widgets, updatedAt: nowISO() }
    await db.dashboards.put(next)
    return next
  },

  async update(id: string, patch: Partial<Pick<Dashboard, 'name' | 'widgets' | 'isDefault'>>): Promise<Dashboard> {
    const existing = await db.dashboards.get(id)
    if (!existing) throw new Error('Dashboard not found')
    const next: Dashboard = { ...existing, ...patch, updatedAt: nowISO() }
    await db.dashboards.put(next)
    return next
  },

  async create(input: { workspaceId: string; name: string; spaceId?: string; widgets?: WidgetInstance[]; isDefault?: boolean }): Promise<Dashboard> {
    const now = nowISO()
    const dashboard: Dashboard = {
      id: createId(),
      workspaceId: input.workspaceId,
      spaceId: input.spaceId,
      name: input.name.trim() || 'Dashboard',
      isDefault: input.isDefault ?? false,
      widgets: input.widgets ?? [],
      createdAt: now,
      updatedAt: now,
    }
    await db.dashboards.add(dashboard)
    return dashboard
  },

  async duplicate(id: string, name?: string): Promise<Dashboard> {
    const existing = await db.dashboards.get(id)
    if (!existing) throw new Error('Dashboard not found')
    const now = nowISO()
    const copy: Dashboard = {
      ...existing,
      id: createId(),
      name: (name ?? `${existing.name} copy`).trim(),
      isDefault: false,
      widgets: existing.widgets.map((w) => ({ ...w, id: createId(), settings: { ...(w.settings ?? {}) }, layout: { ...w.layout } })),
      createdAt: now,
      updatedAt: now,
    }
    await db.dashboards.add(copy)
    return copy
  },

  async remove(id: string): Promise<void> {
    await db.dashboards.delete(id)
  },
}
