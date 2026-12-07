import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { WidgetFrame } from '../WidgetFrame'
import type { WidgetRenderProps } from '../registry'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { tasksRepository } from '@/core/repositories/tasks'
import { projectsRepository } from '@/core/repositories/projects'
import { objectivesRepository } from '@/core/repositories/objectives'
import { formatDateMedium, todayISO, toISODate } from '@/lib/date'
import { cn } from '@/lib/cn'

interface CalendarEvent {
  id: string
  date: string
  title: string
  kind: 'Task' | 'Project' | 'Objective'
  href: string
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function CalendarWidget(_props: WidgetRenderProps) {
  const settings = useAppStore((s) => s.settings)
  const spaceId = settings?.activeSpaceId
  const weekStartsOn = settings?.weekStartsOn ?? 1

  const [monthStart, setMonthStart] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [selected, setSelected] = useState(todayISO())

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

  const events = useMemo<CalendarEvent[]>(() => {
    const result: CalendarEvent[] = []
    for (const task of tasks ?? []) {
      if (!task.dueDate || task.parentTaskId) continue
      result.push({ id: task.id, date: task.dueDate, title: task.title, kind: 'Task', href: `/tasks/${task.id}` })
    }
    for (const project of projects ?? []) {
      if (!project.targetDate) continue
      result.push({ id: project.id, date: project.targetDate, title: project.name, kind: 'Project', href: `/projects/${project.id}` })
    }
    for (const objective of objectives ?? []) {
      if (!objective.targetDate) continue
      result.push({ id: objective.id, date: objective.targetDate, title: objective.title, kind: 'Objective', href: `/objectives/${objective.id}` })
    }
    return result
  }, [tasks, projects, objectives])

  const byDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>()
    for (const event of events) {
      const list = map.get(event.date) ?? []
      list.push(event)
      map.set(event.date, list)
    }
    return map
  }, [events])

  const days = useMemo(() => {
    const year = monthStart.getFullYear()
    const month = monthStart.getMonth()
    const first = new Date(year, month, 1)
    const offset = (first.getDay() - weekStartsOn + 7) % 7
    const cells: Array<{ date: string; inMonth: boolean; day: number }> = []
    for (let i = 0; i < 42; i++) {
      const date = new Date(year, month, 1 - offset + i)
      cells.push({ date: toISODate(date), inMonth: date.getMonth() === month, day: date.getDate() })
    }
    return cells
  }, [monthStart, weekStartsOn])

  const labels = weekStartsOn === 1 ? DAY_LABELS : [...DAY_LABELS.slice(6), ...DAY_LABELS.slice(0, 6)]
  const selectedEvents = byDate.get(selected) ?? []
  const today = todayISO()

  return (
    <WidgetFrame
      title="Calendar"
      subtitle={monthStart.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
      action={
        <div className="flex items-center gap-1">
          <button
            onClick={() => setMonthStart(new Date(monthStart.getFullYear(), monthStart.getMonth() - 1, 1))}
            className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
            aria-label="Previous month"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            onClick={() => { const now = new Date(); setMonthStart(new Date(now.getFullYear(), now.getMonth(), 1)); setSelected(today) }}
            className="rounded-[4px] px-1.5 py-1 text-[10px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
          >
            Today
          </button>
          <button
            onClick={() => setMonthStart(new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1))}
            className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
            aria-label="Next month"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-7 gap-1 text-center">
        {labels.map((label) => (
          <span key={label} className="pb-1 text-[9px] uppercase tracking-[0.06em] text-[var(--text-muted)]">{label.slice(0, 1)}</span>
        ))}
        {days.map((cell) => {
          const dayEvents = byDate.get(cell.date) ?? []
          const isToday = cell.date === today
          const isSelected = cell.date === selected
          return (
            <button
              key={cell.date}
              onClick={() => setSelected(cell.date)}
              className={cn(
                'relative flex aspect-square flex-col items-center justify-center rounded-[4px] text-[11px] tabular-nums transition-colors',
                cell.inMonth ? 'text-[var(--text-secondary)]' : 'text-[var(--text-muted)] opacity-40',
                isSelected ? 'bg-[var(--surface-hover)] text-[var(--text)]' : 'hover:bg-[var(--surface)]',
                isToday && !isSelected && 'ring-1 ring-[var(--border)]',
              )}
            >
              {cell.day}
              {dayEvents.length > 0 ? (
                <span className="absolute bottom-0.5 flex gap-0.5">
                  {dayEvents.slice(0, 3).map((event, index) => (
                    <span
                      key={`${event.kind}-${event.id}-${index}`}
                      className={cn(
                        'h-1 w-1 rounded-full',
                        event.kind === 'Task' ? 'bg-[#AEB4BD]' : event.kind === 'Project' ? 'bg-[#8AA7C8]' : 'bg-[#C9B07A]',
                      )}
                    />
                  ))}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
        <p className="mb-2 text-[11px] text-[var(--text-muted)]">{formatDateMedium(selected)}</p>
        {selectedEvents.length === 0 ? (
          <p className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]"><CalendarDays size={12} />No deadlines on this day.</p>
        ) : (
          <ul className="space-y-1">
            {selectedEvents.slice(0, 4).map((event) => (
              <li key={`${event.kind}-${event.id}`}>
                <Link to={event.href} className="flex items-center gap-2 rounded-[4px] px-1.5 py-1 text-[11px] hover:bg-[var(--surface)]">
                  <span className={cn(
                    'h-1.5 w-1.5 shrink-0 rounded-full',
                    event.kind === 'Task' ? 'bg-[#AEB4BD]' : event.kind === 'Project' ? 'bg-[#8AA7C8]' : 'bg-[#C9B07A]',
                  )} />
                  <span className="min-w-0 flex-1 truncate text-[var(--text-secondary)]">{event.title}</span>
                  <span className="shrink-0 text-[10px] text-[var(--text-muted)]">{event.kind}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </WidgetFrame>
  )
}
