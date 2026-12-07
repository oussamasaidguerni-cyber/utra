import { describe, expect, it } from 'vitest'
import { calculateObjectiveProgress, calculateProjectProgress, defaultObjectiveSource } from './objectives'
import type { Habit, HabitEntry, Milestone, Objective, Project, Task } from '@/types'

function makeObjective(overrides: Partial<Objective> = {}): Objective {
  return {
    id: 'obj-1',
    workspaceId: 'ws-1',
    spaceId: 'space-1',
    title: 'Objective',
    status: 'active',
    tags: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function makeMilestone(id: string, done: boolean): Milestone {
  return {
    id,
    objectiveId: 'obj-1',
    title: `Milestone ${id}`,
    done,
    order: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

function makeTask(id: string, overrides: Partial<Task> = {}): Task {
  return {
    id,
    workspaceId: 'ws-1',
    spaceId: 'space-1',
    title: `Task ${id}`,
    status: 'todo',
    priority: 'medium',
    tags: [],
    customFields: {},
    order: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function makeProject(id: string, overrides: Partial<Project> = {}): Project {
  return {
    id,
    workspaceId: 'ws-1',
    spaceId: 'space-1',
    name: `Project ${id}`,
    status: 'active',
    tags: [],
    customFields: {},
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function makeHabit(id: string, overrides: Partial<Habit> = {}): Habit {
  return {
    id,
    workspaceId: 'ws-1',
    spaceId: 'space-1',
    name: `Habit ${id}`,
    type: 'binary',
    target: 1,
    schedule: { kind: 'daily' },
    archived: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function entry(habitId: string, date: string, value: number): HabitEntry {
  return {
    id: `${habitId}-${date}`,
    habitId,
    date,
    value,
    createdAt: `${date}T08:00:00.000Z`,
    updatedAt: `${date}T08:00:00.000Z`,
  }
}

const baseInput = {
  tasks: [] as Task[],
  projects: [] as Project[],
  habits: [] as Habit[],
  entriesByHabit: {} as Record<string, HabitEntry[]>,
  today: '2026-03-03',
}

describe('objective progress sources', () => {
  it('derives progress from milestones', () => {
    const result = calculateObjectiveProgress({
      ...baseInput,
      objective: makeObjective({ progressSource: 'milestones' }),
      milestones: [makeMilestone('m1', true), makeMilestone('m2', false)],
    })
    expect(result.source).toBe('milestones')
    expect(result.pct).toBe(50)
    expect(result.hasData).toBe(true)
    expect(result.contributions).toHaveLength(2)
    expect(result.label).toContain('1/2')
  })

  it('reports milestones with no data honestly', () => {
    const result = calculateObjectiveProgress({
      ...baseInput,
      objective: makeObjective({ progressSource: 'milestones' }),
      milestones: [],
    })
    expect(result.pct).toBe(0)
    expect(result.hasData).toBe(false)
  })

  it('uses manual value only when manual is the selected source', () => {
    const manual = calculateObjectiveProgress({
      ...baseInput,
      objective: makeObjective({ progressSource: 'manual', progressManual: 40 }),
      milestones: [makeMilestone('m1', true)],
    })
    expect(manual.pct).toBe(40)
    expect(manual.manualValue).toBe(40)
    expect(manual.contributions[0].label).toBe('Manual value')

    const milestones = calculateObjectiveProgress({
      ...baseInput,
      objective: makeObjective({ progressSource: 'milestones', progressManual: 40 }),
      milestones: [makeMilestone('m1', false)],
    })
    expect(milestones.pct).toBe(0)
    expect(milestones.manualValue).toBe(40)
  })

  it('derives progress from linked top-level tasks', () => {
    const objective = makeObjective({ progressSource: 'tasks' })
    const result = calculateObjectiveProgress({
      ...baseInput,
      objective,
      milestones: [],
      tasks: [
        makeTask('t1', { objectiveId: objective.id, status: 'done' }),
        makeTask('t2', { objectiveId: objective.id, status: 'done' }),
        makeTask('t3', { objectiveId: objective.id, status: 'in_progress' }),
        makeTask('t4', { objectiveId: objective.id, status: 'done', parentTaskId: 't1' }),
        makeTask('t5', { objectiveId: 'other', status: 'done' }),
      ],
    })
    expect(result.source).toBe('tasks')
    expect(result.pct).toBe(67)
    expect(result.hasData).toBe(true)
    expect(result.contributions).toHaveLength(3)
  })

  it('averages linked project progress, respecting project task or manual sources', () => {
    const objective = makeObjective({ progressSource: 'projects' })
    const p1 = makeProject('p1', { objectiveId: objective.id })
    const p2 = makeProject('p2', { objectiveId: objective.id, progressManual: 80 })
    const result = calculateObjectiveProgress({
      ...baseInput,
      objective,
      milestones: [],
      projects: [p1, p2],
      tasks: [
        makeTask('a', { projectId: p1.id, status: 'done' }),
        makeTask('b', { projectId: p1.id, status: 'todo' }),
      ],
    })
    expect(result.pct).toBe(65)
    expect(result.hasData).toBe(true)
    expect(result.contributions).toHaveLength(2)
  })

  it('excludes skipped habit days from habit-derived progress', () => {
    const objective = makeObjective({ progressSource: 'habits', progressHabitWindow: 3 })
    const habit = makeHabit('h1', { objectiveId: objective.id })
    const result = calculateObjectiveProgress({
      ...baseInput,
      objective,
      milestones: [],
      habits: [habit],
      entriesByHabit: {
        h1: [entry('h1', '2026-03-01', 1), entry('h1', '2026-03-02', -1), entry('h1', '2026-03-03', 1)],
      },
    })
    expect(result.source).toBe('habits')
    expect(result.pct).toBe(100)
    expect(result.hasData).toBe(true)
    expect(result.contributions[0].total).toBe(2)
  })

  it('falls back to milestones when no explicit source exists', () => {
    expect(defaultObjectiveSource(makeObjective(), [makeMilestone('m1', false)])).toBe('milestones')
    expect(defaultObjectiveSource(makeObjective({ progressManual: 30 }), [])).toBe('manual')
  })

  it('calculates project progress from tasks before manual value', () => {
    const project = makeProject('p1', { progressManual: 90 })
    const withTasks = calculateProjectProgress(project, [
      makeTask('a', { projectId: project.id, status: 'done' }),
      makeTask('b', { projectId: project.id, status: 'todo' }),
      makeTask('c', { projectId: project.id, status: 'done', parentTaskId: 'a' }),
    ])
    expect(withTasks).toMatchObject({ derived: 'tasks', done: 1, total: 2, pct: 50 })

    const manual = calculateProjectProgress(project, [])
    expect(manual).toMatchObject({ derived: 'manual', pct: 90 })

    const none = calculateProjectProgress(makeProject('p2'), [])
    expect(none).toMatchObject({ derived: 'none', pct: 0 })
  })
})
