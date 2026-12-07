import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/core/database/db'
import { bootstrapDatabase } from '@/core/database/bootstrap'
import { tasksRepository } from './tasks'
import { categoriesRepository } from './categories'
import { customFieldsRepository } from './custom-fields'
import { habitsRepository } from './habits'
import { milestonesRepository } from './milestones'
import { projectsRepository } from './projects'
import { searchWorkspace } from '@/core/search'
import { calculateHistoricalConsistency, getScheduleForDate } from '@/core/analytics/habits'

describe('v0.2 integration flows', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('supports task categories, custom fields, and bulk operations', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id
    const ws = boot.workspace.id

    const cat = await categoriesRepository.create({ workspaceId: ws, spaceId, kind: 'task', name: 'School' })
    const field = await customFieldsRepository.create({ workspaceId: ws, entity: 'task', name: 'Effort', type: 'number' })

    const t1 = await tasksRepository.create({ workspaceId: ws, spaceId, title: 'A', categoryId: cat.id })
    const t2 = await tasksRepository.create({ workspaceId: ws, spaceId, title: 'B' })

    // custom field value
    await tasksRepository.update(t1.id, { customFields: { [field.id]: 3 } })
    const updated = await tasksRepository.get(t1.id)
    expect(updated?.customFields[field.id]).toBe(3)
    expect(updated?.categoryId).toBe(cat.id)

    // bulk operations
    await tasksRepository.bulkUpdate([t1.id, t2.id], { status: 'in_progress', priority: 'high' })
    const afterBulk = await tasksRepository.listBySpace(spaceId)
    expect(afterBulk.every((t) => t.status === 'in_progress')).toBe(true)
    expect(afterBulk.every((t) => t.priority === 'high')).toBe(true)

    // board movement equivalent (status update) persists
    await tasksRepository.update(t2.id, { status: 'done' })
    const moved = await tasksRepository.get(t2.id)
    expect(moved?.status).toBe('done')
    expect(moved?.completedAt).toBeTruthy()

    // category delete detaches safely
    await categoriesRepository.remove(cat.id)
    const afterCatDelete = await tasksRepository.get(t1.id)
    expect(afterCatDelete?.categoryId).toBeUndefined()
  })

  it('preserves habit history when schedule changes (versioned)', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id
    const ws = boot.workspace.id

    const habit = await habitsRepository.create({
      workspaceId: ws,
      spaceId,
      name: 'Read',
      type: 'binary',
      schedule: { kind: 'daily' },
    })

    // record completions in early period
    await habitsRepository.recordEntry(habit.id, 1, '2026-03-01')
    await habitsRepository.recordEntry(habit.id, 1, '2026-03-02')
    await habitsRepository.recordEntry(habit.id, 1, '2026-03-03')

    // Establish explicit version history: daily from start, then weekly from 2026-03-06
    await habitsRepository.update(habit.id, { schedule: { kind: 'daily' }, scheduleEffectiveDate: '2026-03-01' })
    const changed = await habitsRepository.update(habit.id, {
      schedule: { kind: 'weekly', days: [1] }, // Mondays only
      scheduleEffectiveDate: '2026-03-06',
    })

    expect(changed.schedule.kind).toBe('weekly')
    expect((changed.scheduleVersions ?? []).length).toBeGreaterThanOrEqual(2)

    // historical schedule before change remains daily
    expect(getScheduleForDate(changed, '2026-03-02').kind).toBe('daily')
    // after change is weekly
    expect(getScheduleForDate(changed, '2026-03-09').kind).toBe('weekly')

    const entries = await habitsRepository.listEntries(habit.id)
    const historical = calculateHistoricalConsistency(changed, entries, '2026-03-01', '2026-03-05')
    expect(historical.scheduled).toBe(5) // daily
    expect(historical.completed).toBe(3)

    const after = calculateHistoricalConsistency(changed, entries, '2026-03-06', '2026-03-12')
    expect(after.scheduled).toBe(1) // only Monday 2026-03-09
  })

  it('calculates objective milestone progress from real records', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id
    const ws = boot.workspace.id

    const now = new Date().toISOString()
    await db.objectives.add({ id: 'obj1', workspaceId: ws, spaceId, title: 'Graduate', status: 'active', tags: [], createdAt: now, updatedAt: now })
    const m1 = await milestonesRepository.create({ objectiveId: 'obj1', title: 'Semester 1' })
    const m2 = await milestonesRepository.create({ objectiveId: 'obj1', title: 'Semester 2' })
    await milestonesRepository.toggle(m1.id)

    const milestones = await milestonesRepository.listByObjective('obj1')
    const done = milestones.filter((m) => m.done).length
    expect(milestones).toHaveLength(2)
    expect(done).toBe(1)
    expect(m2.done).toBe(false)
  })

  it('search finds entities and activity records have deep-link refs', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id
    const ws = boot.workspace.id

    const project = await projectsRepository.create({ workspaceId: ws, spaceId, name: 'Thesis Project' })
    await tasksRepository.create({ workspaceId: ws, spaceId, title: 'Write thesis draft', projectId: project.id })

    const results = await searchWorkspace('thesis')
    expect(results.projects.some((p) => p.id === project.id)).toBe(true)
    expect(results.tasks.some((t) => t.title.includes('thesis'))).toBe(true)

    const events = await db.activityEvents.toArray()
    const projectEvent = events.find((e) => e.entityType === 'project' && e.entityId === project.id)
    expect(projectEvent).toBeTruthy()
    expect(projectEvent?.entityId).toBe(project.id)
    expect(projectEvent?.spaceId).toBe(spaceId)
  })
})
