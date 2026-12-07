import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { bootstrapDatabase } from './bootstrap'

describe('bootstrapDatabase', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('creates workspace, spaces, settings, and dashboard on first run', async () => {
    const result = await bootstrapDatabase()
    expect(result.workspace.name).toBe('Personal Workspace')
    expect(result.spaces.length).toBeGreaterThanOrEqual(1)
    expect(result.settings.activeWorkspaceId).toBe(result.workspace.id)
    expect(result.dashboard.isDefault).toBe(true)
    expect(result.dashboard.widgets.length).toBeGreaterThan(0)
  })

  it('is idempotent', async () => {
    const first = await bootstrapDatabase()
    const second = await bootstrapDatabase()
    expect(second.workspace.id).toBe(first.workspace.id)
    expect((await db.spaces.toArray()).length).toBe((await db.spaces.where('workspaceId').equals(first.workspace.id).toArray()).length)
    const settingsCount = await db.settings.count()
    expect(settingsCount).toBe(1)
  })
})
