import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/core/database/db'
import { bootstrapDatabase } from '@/core/database/bootstrap'
import { habitsRepository } from './habits'

describe('habitsRepository delete/restore', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('deletes a habit and its entries, and restores them', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id
    const habit = await habitsRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      name: 'Read',
      type: 'binary',
      schedule: { kind: 'daily' },
    })
    await habitsRepository.recordEntry(habit.id, 1, '2026-12-01')
    await habitsRepository.recordEntry(habit.id, 1, '2026-12-02')

    const snapshot = await habitsRepository.remove(habit.id)
    expect(snapshot).not.toBeNull()
    expect(await db.habits.get(habit.id)).toBeUndefined()
    expect((await db.habitEntries.where('habitId').equals(habit.id).toArray())).toHaveLength(0)

    await habitsRepository.restore(snapshot!)
    expect((await db.habits.get(habit.id))?.name).toBe('Read')
    expect((await db.habitEntries.where('habitId').equals(habit.id).toArray())).toHaveLength(2)
  })
})
