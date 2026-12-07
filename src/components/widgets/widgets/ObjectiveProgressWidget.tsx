import { useMemo } from 'react'
import { Target } from 'lucide-react'
import { Link } from 'react-router-dom'
import { WidgetFrame } from '../WidgetFrame'
import type { WidgetRenderProps } from '../registry'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { tasksRepository } from '@/core/repositories/tasks'
import { projectsRepository } from '@/core/repositories/projects'
import { habitsRepository } from '@/core/repositories/habits'
import { milestonesRepository } from '@/core/repositories/milestones'
import { objectivesRepository } from '@/core/repositories/objectives'
import { calculateObjectiveProgress } from '@/core/analytics/objectives'
import { todayISO } from '@/lib/date'
import type { HabitEntry } from '@/types'

export function ObjectiveProgressWidget({ widget }: WidgetRenderProps) {
  const settings = useAppStore((s) => s.settings)
  const spaceId = settings?.activeSpaceId
  const limitSetting = widget.settings.limit
  const limit = typeof limitSetting === 'number' && Number.isFinite(limitSetting) ? Math.max(1, Math.min(10, limitSetting)) : 5

  const { data } = useRepoQuery(async () => {
    if (!spaceId) return []
    const [objectives, tasks, projects, habits] = await Promise.all([
      objectivesRepository.listBySpace(spaceId),
      tasksRepository.listBySpace(spaceId),
      projectsRepository.listBySpace(spaceId),
      habitsRepository.listBySpace(spaceId),
    ])
    const active = objectives.filter((objective) => objective.status === 'active').slice(0, limit)
    const today = todayISO()
    const results: Array<{ id: string; title: string; pct: number; label: string; hasData: boolean }> = []
    for (const objective of active) {
      const milestones = await milestonesRepository.listByObjective(objective.id)
      const linkedHabits = habits.filter((habit) => habit.objectiveId === objective.id)
      const entriesByHabit: Record<string, HabitEntry[]> = {}
      for (const habit of linkedHabits) entriesByHabit[habit.id] = await habitsRepository.listEntries(habit.id)
      const progress = calculateObjectiveProgress({ objective, milestones, tasks, projects, habits, entriesByHabit, today })
      results.push({ id: objective.id, title: objective.title, pct: progress.pct, label: progress.label, hasData: progress.hasData })
    }
    return results
  }, [spaceId, limit])

  const items = data ?? []

  return (
    <WidgetFrame
      title="Objective progress"
      subtitle="Derived from each objective's selected source."
      action={<Link to="/objectives" className="text-[12px] text-[var(--text-secondary)] hover:text-[var(--text)]">View all</Link>}
    >
      {items.length === 0 ? (
        <div className="flex h-full min-h-[140px] flex-col items-start justify-center">
          <Target size={20} className="mb-3 text-[var(--text-muted)]" />
          <p className="text-[14px] text-[var(--text-secondary)]">No active objectives.</p>
          <p className="mt-1 text-[12px] text-[var(--text-muted)]">Set objectives to track progress from milestones, tasks, projects, or habits.</p>
        </div>
      ) : (
        <ul className="space-y-3.5">
          {items.map((objective) => (
            <li key={objective.id}>
              <Link to={`/objectives/${objective.id}`} className="group block">
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate text-[13px] text-[var(--text)] group-hover:underline">{objective.title}</p>
                  <span className="shrink-0 text-[11px] tabular-nums text-[var(--text-muted)]">{objective.pct}%</span>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-[#23272D]">
                  <div className="h-1.5 rounded-full bg-[#AEB4BD]" style={{ width: `${Math.max(objective.hasData ? 1 : 0, objective.pct)}%` }} />
                </div>
                <p className="mt-1 text-[10px] text-[var(--text-muted)]">{objective.label}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </WidgetFrame>
  )
}
