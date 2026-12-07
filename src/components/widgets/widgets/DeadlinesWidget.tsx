import { useMemo } from 'react'
import { CalendarClock, Clock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { WidgetFrame } from '../WidgetFrame'
import type { WidgetRenderProps } from '../registry'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { tasksRepository } from '@/core/repositories/tasks'
import { projectsRepository } from '@/core/repositories/projects'
import { objectivesRepository } from '@/core/repositories/objectives'
import { addDays, formatDateMedium, isBefore, relativeDayLabel, todayISO } from '@/lib/date'
import { cn } from '@/lib/cn'

interface DeadlineItem {
  id: string
  title: string
  date: string
  kind: 'Task' | 'Project' | 'Objective'
  href: string
}

function numberOf(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

export function DeadlinesWidget({ widget }: WidgetRenderProps) {
  const settings = useAppStore((s) => s.settings)
  const spaceId = settings?.activeSpaceId
  const days = Math.max(1, Math.min(365, numberOf(widget.settings.days, 14)))

  const { data: tasks } = useRepoQuery(
    () => (spaceId ? tasksRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )
  const { data: projects } = useRepoQuery(
    () => (spaceId ? projectsRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )
  const { data: objectives } = useRepoQuery(
    () => (spaceId ? objectivesRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )

  const items = useMemo<DeadlineItem[]>(() => {
    const today = todayISO()
    const limit = addDays(today, days)
    const result: DeadlineItem[] = []
    for (const task of tasks ?? []) {
      if (!task.dueDate || task.parentTaskId) continue
      if (task.status === 'done' || task.status === 'archived') continue
      if (task.dueDate > limit) continue
      result.push({ id: task.id, title: task.title, date: task.dueDate, kind: 'Task', href: `/tasks/${task.id}` })
    }
    for (const project of projects ?? []) {
      if (!project.targetDate || project.status === 'completed' || project.status === 'archived') continue
      if (project.targetDate > limit) continue
      result.push({ id: project.id, title: project.name, date: project.targetDate, kind: 'Project', href: `/projects/${project.id}` })
    }
    for (const objective of objectives ?? []) {
      if (!objective.targetDate || objective.status === 'completed' || objective.status === 'archived') continue
      if (objective.targetDate > limit) continue
      result.push({ id: objective.id, title: objective.title, date: objective.targetDate, kind: 'Objective', href: `/objectives/${objective.id}` })
    }
    return result.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12)
  }, [tasks, projects, objectives, days])

  const today = todayISO()

  return (
    <WidgetFrame
      title="Deadlines"
      subtitle={`Next ${days} days, including overdue items.`}
      action={<Link to="/tasks" className="text-[12px] text-[var(--text-secondary)] hover:text-[var(--text)]">Tasks</Link>}
    >
      {items.length === 0 ? (
        <div className="flex h-full min-h-[140px] flex-col items-start justify-center">
          <CalendarClock size={20} className="mb-3 text-[var(--text-muted)]" />
          <p className="text-[14px] text-[var(--text-secondary)]">Nothing due in this window.</p>
          <p className="mt-1 text-[12px] text-[var(--text-muted)]">Add due dates to tasks, projects, or objectives to see them here.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const overdue = isBefore(item.date, today)
            return (
              <li key={`${item.kind}-${item.id}`}>
                <Link to={item.href} className="flex items-center gap-3 rounded-[6px] border border-[var(--border-subtle)] px-3 py-2 hover:bg-[var(--surface)]">
                  <span className={cn('shrink-0 text-[var(--text-muted)]', overdue && 'text-[#E7A0A0]')}>{overdue ? <Clock size={14} /> : <CalendarClock size={14} />}</span>
                  <span className="min-w-0 flex-1 truncate text-[13px] text-[var(--text)]">{item.title}</span>
                  <span className="shrink-0 text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">{item.kind}</span>
                  <span className={cn('shrink-0 text-[11px] tabular-nums text-[var(--text-muted)]', overdue && 'text-[#E7A0A0]')}>
                    {overdue ? `Overdue · ${formatDateMedium(item.date)}` : relativeDayLabel(item.date)}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </WidgetFrame>
  )
}
