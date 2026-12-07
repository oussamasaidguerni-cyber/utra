import type {
  Habit,
  HabitEntry,
  ISODate,
  Milestone,
  Objective,
  ObjectiveProgressSource,
  Project,
  Task,
} from '@/types'
import { calculateConsistency, isHabitCompletedOn, getScheduledDatesInRange } from './habits'
import { addDays } from '@/lib/date'

export interface ProgressContribution {
  id: string
  label: string
  detail: string
  done: number
  total: number
  pct: number
  href?: string
}

export interface ObjectiveProgress {
  source: ObjectiveProgressSource
  pct: number
  label: string
  contributions: ProgressContribution[]
  manualValue: number | null
  /** True when the currently selected source has data. False means 0% is shown honestly because nothing contributes yet. */
  hasData: boolean
}

export interface ProjectProgress {
  pct: number
  derived: 'tasks' | 'manual' | 'none'
  done: number
  total: number
}

const clampPct = (value: number) => Math.max(0, Math.min(100, Math.round(value)))

export function calculateProjectProgress(project: Project, tasks: Task[]): ProjectProgress {
  const linked = tasks.filter((t) => t.projectId === project.id && !t.parentTaskId)
  const done = linked.filter((t) => t.status === 'done').length
  const total = linked.length
  if (total > 0) return { pct: clampPct((done / total) * 100), derived: 'tasks', done, total }
  if (project.progressManual !== undefined && project.progressManual !== null) {
    return { pct: clampPct(project.progressManual), derived: 'manual', done: 0, total: 0 }
  }
  return { pct: 0, derived: 'none', done: 0, total: 0 }
}

export function defaultObjectiveSource(objective: Objective, milestones: Milestone[]): ObjectiveProgressSource {
  if (objective.progressSource) return objective.progressSource
  if (milestones.length > 0) return 'milestones'
  if (objective.progressManual !== undefined) return 'manual'
  return 'milestones'
}

export interface ObjectiveProgressInput {
  objective: Objective
  milestones: Milestone[]
  tasks: Task[]
  projects: Project[]
  habits: Habit[]
  entriesByHabit: Record<string, HabitEntry[]>
  today: ISODate
}

export function calculateObjectiveProgress(input: ObjectiveProgressInput): ObjectiveProgress {
  const { objective, milestones, tasks, projects, habits, entriesByHabit, today } = input
  const source = defaultObjectiveSource(objective, milestones)
  const manualValue = objective.progressManual ?? null

  if (source === 'manual') {
    const pct = clampPct(objective.progressManual ?? 0)
    return {
      source,
      pct,
      label: 'Manual progress',
      manualValue,
      hasData: objective.progressManual !== undefined,
      contributions: [
        {
          id: objective.id,
          label: 'Manual value',
          detail: objective.progressManual === undefined ? 'Not set' : `${pct}% entered manually`,
          done: pct,
          total: 100,
          pct,
        },
      ],
    }
  }

  if (source === 'milestones') {
    const done = milestones.filter((m) => m.done).length
    const total = milestones.length
    return {
      source,
      pct: total === 0 ? 0 : clampPct((done / total) * 100),
      label: total === 0 ? 'No milestones yet' : `Milestones (${done}/${total})`,
      manualValue,
      hasData: total > 0,
      contributions: milestones.map((m) => ({
        id: m.id,
        label: m.title,
        detail: m.done ? 'Completed' : m.dueDate ? `Due ${m.dueDate}` : 'Open',
        done: m.done ? 1 : 0,
        total: 1,
        pct: m.done ? 100 : 0,
      })),
    }
  }

  if (source === 'tasks') {
    const linked = tasks.filter((t) => t.objectiveId === objective.id && !t.parentTaskId)
    const done = linked.filter((t) => t.status === 'done').length
    const total = linked.length
    return {
      source,
      pct: total === 0 ? 0 : clampPct((done / total) * 100),
      label: total === 0 ? 'No linked tasks yet' : `Linked tasks (${done}/${total})`,
      manualValue,
      hasData: total > 0,
      contributions: linked.map((t) => ({
        id: t.id,
        label: t.title,
        detail: t.status.replace('_', ' '),
        done: t.status === 'done' ? 1 : 0,
        total: 1,
        pct: t.status === 'done' ? 100 : 0,
        href: `/tasks/${t.id}`,
      })),
    }
  }

  if (source === 'projects') {
    const linked = projects.filter((p) => p.objectiveId === objective.id)
    const contributions = linked.map((project) => {
      const progress = calculateProjectProgress(project, tasks)
      const detail =
        progress.derived === 'tasks'
          ? `${progress.done}/${progress.total} tasks complete`
          : progress.derived === 'manual'
            ? 'Manual project progress'
            : 'No tasks or manual progress'
      return {
        id: project.id,
        label: project.name,
        detail,
        done: progress.derived === 'tasks' ? progress.done : progress.pct,
        total: progress.derived === 'tasks' ? progress.total : 100,
        pct: progress.pct,
        href: `/projects/${project.id}`,
      }
    })
    const pct = contributions.length === 0 ? 0 : clampPct(contributions.reduce((sum, c) => sum + c.pct, 0) / contributions.length)
    return {
      source,
      pct,
      label: contributions.length === 0 ? 'No linked projects yet' : `Project progress (${contributions.length} linked)`,
      manualValue,
      hasData: contributions.length > 0,
      contributions,
    }
  }

  // habits
  const windowDays = Math.max(1, objective.progressHabitWindow ?? 30)
  const start = addDays(today, -(windowDays - 1))
  const linked = habits.filter((h) => h.objectiveId === objective.id)
  let completed = 0
  let due = 0
  let totalScheduled = 0
  const contributions = linked.map((habit) => {
    const entries = entriesByHabit[habit.id] ?? []
    const scheduled = getScheduledDatesInRange(habit, start, today)
    const skipped = scheduled.filter((d) => entries.some((e) => e.date === d && e.value === -1)).length
    const habitCompleted = scheduled.filter((d) => isHabitCompletedOn(habit, entries, d)).length
    completed += habitCompleted
    due += scheduled.length - skipped
    totalScheduled += scheduled.length
    const consistency = calculateConsistency(habit, entries, windowDays, today)
    return {
      id: habit.id,
      label: habit.name,
      detail: `${consistency.rate}% over ${windowDays} days (${habitCompleted}/${scheduled.length - skipped})`,
      done: habitCompleted,
      total: scheduled.length - skipped,
      pct: consistency.rate,
    }
  })
  return {
    source,
    pct: due === 0 ? 0 : clampPct((completed / due) * 100),
    label: linked.length === 0 ? 'No linked habits yet' : `Habit consistency (${windowDays} days)`,
    manualValue,
    hasData: linked.length > 0 && totalScheduled > 0,
    contributions,
  }
}
