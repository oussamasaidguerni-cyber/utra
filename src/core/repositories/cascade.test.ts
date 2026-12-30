import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/core/database/db'
import { bootstrapDatabase } from '@/core/database/bootstrap'
import { projectsRepository } from './projects'
import { objectivesRepository } from './objectives'
import { tasksRepository } from './tasks'
import { habitsRepository } from './habits'
import { milestonesRepository } from './milestones'

describe('delete data integrity', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('deleting a project detaches tasks and removes project milestones', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id
    const project = await projectsRepository.create({ workspaceId: boot.workspace.id, spaceId, name: 'P' })
    const task = await tasksRepository.create({ workspaceId: boot.workspace.id, spaceId, title: 'T', projectId: project.id })
    const ms = await milestonesRepository.create({ projectId: project.id, title: 'M' })

    await projectsRepository.remove(project.id)

    expect(await db.projects.get(project.id)).toBeUndefined()
    const updatedTask = await db.tasks.get(task.id)
    expect(updatedTask?.projectId).toBeUndefined()
    expect(await db.milestones.get(ms.id)).toBeUndefined()
  })

  it('deleting an objective detaches linked records and removes objective milestones', async () => {
    const boot = await bootstrapDatabase()
    const spaceId = boot.spaces[0].id
    const obj = await objectivesRepository.create({ workspaceId: boot.workspace.id, spaceId, title: 'O' })
    const project = await projectsRepository.create({ workspaceId: boot.workspace.id, spaceId, name: 'P', objectiveId: obj.id })
    const task = await tasksRepository.create({ workspaceId: boot.workspace.id, spaceId, title: 'T', objectiveId: obj.id })
    const habit = await habitsRepository.create({ workspaceId: boot.workspace.id, spaceId, name: 'H', type: 'binary', schedule: { kind: 'daily' }, objectiveId: obj.id })
    const ms = await milestonesRepository.create({ objectiveId: obj.id, title: 'M' })

    await objectivesRepository.remove(obj.id)

    expect(await db.objectives.get(obj.id)).toBeUndefined()
    expect((await db.projects.get(project.id))?.objectiveId).toBeUndefined()
    expect((await db.tasks.get(task.id))?.objectiveId).toBeUndefined()
    expect((await db.habits.get(habit.id))?.objectiveId).toBeUndefined()
    expect(await db.milestones.get(ms.id)).toBeUndefined()
  })
})
