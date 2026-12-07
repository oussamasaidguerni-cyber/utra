import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/core/database/db'
import { bootstrapDatabase } from '@/core/database/bootstrap'
import { tasksRepository } from './tasks'

describe('tasksRepository', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('creates and lists tasks', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id
    const task = await tasksRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      title: 'Test task',
      priority: 'high',
    })
    expect(task.id).toBeTruthy()
    const tasks = await tasksRepository.listBySpace(spaceId)
    expect(tasks).toHaveLength(1)
    expect(tasks[0].title).toBe('Test task')
    expect(tasks[0].priority).toBe('high')
  })

  it('toggles completion and records activity', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id
    const task = await tasksRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      title: 'Finish',
    })
    const done = await tasksRepository.toggleDone(task.id)
    expect(done.status).toBe('done')
    expect(done.completedAt).toBeTruthy()

    const reopened = await tasksRepository.toggleDone(task.id)
    expect(reopened.status).toBe('todo')
    expect(reopened.completedAt).toBeUndefined()

    const events = await db.activityEvents.toArray()
    const types = events.map((e) => e.type)
    expect(types).toContain('task.created')
    expect(types).toContain('task.completed')
    expect(types).toContain('task.reopened')
  })
})
