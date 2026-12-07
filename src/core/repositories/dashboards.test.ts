import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/core/database/db'
import { bootstrapDatabase } from '@/core/database/bootstrap'
import { dashboardsRepository } from './dashboards'
import type { WidgetInstance } from '@/types'

function widget(id: string, settings: Record<string, unknown> = {}): WidgetInstance {
  return { id, widgetType: 'deadlines', title: 'Deadlines', settings, layout: { x: 0, y: 1, w: 6, h: 5 } }
}

describe('dashboardsRepository', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('persists widget layout and settings changes', async () => {
    const boot = await bootstrapDatabase()
    const dashboard = await dashboardsRepository.getDefault(boot.workspace.id)
    expect(dashboard).toBeTruthy()

    const nextWidgets = dashboard!.widgets.map((item, index) =>
      index === 0 ? { ...item, layout: { ...item.layout, h: 9 }, settings: { ...item.settings, days: 30 } } : item,
    )
    const updated = await dashboardsRepository.updateWidgets(dashboard!.id, nextWidgets)
    expect(updated.widgets[0].layout.h).toBe(9)

    const reloaded = await dashboardsRepository.get(dashboard!.id)
    expect(reloaded?.widgets[0].layout.h).toBe(9)
    expect(reloaded?.widgets[0].settings.days).toBe(30)
  })

  it('creates, renames, and removes dashboards', async () => {
    const boot = await bootstrapDatabase()
    const created = await dashboardsRepository.create({
      workspaceId: boot.workspace.id,
      name: 'Focus',
      widgets: [widget('w1')],
    })
    expect(created.name).toBe('Focus')
    expect(created.isDefault).toBe(false)

    const renamed = await dashboardsRepository.update(created.id, { name: 'Deep work' })
    expect(renamed.name).toBe('Deep work')

    await dashboardsRepository.remove(created.id)
    expect(await dashboardsRepository.get(created.id)).toBeUndefined()
  })

  it('duplicates a dashboard with independent widgets and settings', async () => {
    const boot = await bootstrapDatabase()
    const source = await dashboardsRepository.create({
      workspaceId: boot.workspace.id,
      name: 'Source',
      isDefault: true,
      widgets: [widget('w1', { days: 14 })],
    })

    const copy = await dashboardsRepository.duplicate(source.id)
    expect(copy.id).not.toBe(source.id)
    expect(copy.name).toBe('Source copy')
    expect(copy.isDefault).toBe(false)
    expect(copy.widgets).toHaveLength(1)
    expect(copy.widgets[0].id).not.toBe(source.widgets[0].id)
    expect(copy.widgets[0].settings).toEqual({ days: 14 })
    expect(copy.widgets[0].layout).toEqual(source.widgets[0].layout)
    expect(copy.widgets[0].settings).not.toBe(source.widgets[0].settings)

    copy.widgets[0].settings.days = 90
    expect(source.widgets[0].settings.days).toBe(14)

    const namedCopy = await dashboardsRepository.duplicate(source.id, 'Named copy')
    expect(namedCopy.name).toBe('Named copy')
    const all = await dashboardsRepository.listByWorkspace(boot.workspace.id)
    expect(all.map((dashboard) => dashboard.name).sort()).toEqual(
      ['Overview', 'Source', 'Source copy', 'Named copy'].sort(),
    )
  })

  it('keeps the bootstrap default dashboard intact across reloads', async () => {
    const boot = await bootstrapDatabase()
    const defaults = await dashboardsRepository.listByWorkspace(boot.workspace.id)
    const defaultDashboards = defaults.filter((dashboard) => dashboard.isDefault && !dashboard.spaceId)
    expect(defaultDashboards).toHaveLength(1)
    expect(defaultDashboards[0].widgets.some((item) => item.widgetType === 'weekly-overview')).toBe(true)
    expect(defaultDashboards[0].widgets.some((item) => item.widgetType === 'deadlines')).toBe(true)
  })
})
