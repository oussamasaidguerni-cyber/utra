import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/core/database/db'
import { bootstrapDatabase } from '@/core/database/bootstrap'
import { tasksRepository } from './tasks'

describe('task recurrence', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('creates the next daily occurrence once when completed', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id
    const task = await tasksRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      title: 'Morning review',
      dueDate: '2026-03-01',
      recurrence: { kind: 'daily' },
    })

    await tasksRepository.update(task.id, { status: 'done' })
    const tasks = await tasksRepository.listBySpace(spaceId)
    expect(tasks).toHaveLength(2)

    const original = tasks.find((t) => t.id === task.id)
    const next = tasks.find((t) => t.id !== task.id)
    expect(original?.status).toBe('done')
    expect(next?.status).toBe('todo')
    expect(next?.dueDate).toBe('2026-03-02')
    expect(next?.completedAt).toBeUndefined()
    expect(next?.recurrence).toEqual({ kind: 'daily' })
  })

  it('does not create duplicates when a completed task is saved again', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id
    const task = await tasksRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      title: 'Weekly review',
      dueDate: '2026-03-02',
      recurrence: { kind: 'weekly' },
    })

    await tasksRepository.update(task.id, { status: 'done' })
    await tasksRepository.update(task.id, { status: 'done' })
    await tasksRepository.update(task.id, { title: 'Weekly review updated' })

    const tasks = await tasksRepository.listBySpace(spaceId)
    expect(tasks).toHaveLength(2)
    expect(tasks.find((t) => t.id !== task.id)?.dueDate).toBe('2026-03-09')
  })

  it('supports monthly and custom recurrence intervals', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id

    const monthly = await tasksRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      title: 'Monthly report',
      dueDate: '2026-03-15',
      recurrence: { kind: 'monthly' },
    })
    await tasksRepository.update(monthly.id, { status: 'done' })
    const monthlyNext = (await tasksRepository.listBySpace(spaceId)).find(
      (t) => t.id !== monthly.id && t.title === 'Monthly report',
    )
    expect(monthlyNext?.dueDate).toBe('2026-04-15')

    const custom = await tasksRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      title: 'Every ten days',
      dueDate: '2026-03-01',
      recurrence: { kind: 'custom', interval: 10 },
    })
    await tasksRepository.update(custom.id, { status: 'done' })
    const customNext = (await tasksRepository.listBySpace(spaceId)).find(
      (t) => t.id !== custom.id && t.title === 'Every ten days',
    )
    expect(customNext?.dueDate).toBe('2026-03-11')
  })

  it('does not create the next occurrence when a task is reopened', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id
    const task = await tasksRepository.create({
      workspaceId: boot.workspace.id,
      spaceId,
      title: 'Daily standup',
      dueDate: '2026-03-01',
      recurrence: { kind: 'daily' },
    })

    await tasksRepository.update(task.id, { status: 'done' })
    await tasksRepository.update(task.id, { status: 'todo' })

    const tasks = await tasksRepository.listBySpace(spaceId)
    expect(tasks).toHaveLength(2)
    expect(tasks.find((t) => t.id === task.id)?.status).toBe('todo')
  })
})
