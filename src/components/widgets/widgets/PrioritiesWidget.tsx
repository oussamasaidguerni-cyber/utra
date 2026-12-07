import { useMemo } from 'react'
import { CheckCircle2, Circle, Clock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { WidgetFrame } from '../WidgetFrame'
import type { WidgetRenderProps } from '../registry'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { tasksRepository } from '@/core/repositories/tasks'
import { todayISO, relativeDayLabel, isBefore } from '@/lib/date'
import { cn } from '@/lib/cn'

const priorityOrder = { urgent: 0, high: 1, medium: 2, low: 3 }

export function PrioritiesWidget(_props: WidgetRenderProps) {
  const settings = useAppStore((s) => s.settings)
  const { data: tasks, refresh } = useRepoQuery(
    () => (settings?.activeSpaceId ? tasksRepository.listBySpace(settings.activeSpaceId) : Promise.resolve([])),
    [settings?.activeSpaceId],
  )

  const items = useMemo(() => {
    const all = (tasks ?? []).filter((t) => t.status !== 'done' && t.status !== 'archived')
    return all
      .sort((a, b) => {
        const ad = a.dueDate ?? '9999-99-99'
        const bd = b.dueDate ?? '9999-99-99'
        if (ad !== bd) return ad.localeCompare(bd)
        return priorityOrder[a.priority] - priorityOrder[b.priority]
      })
      .slice(0, 6)
  }, [tasks])

  return (
    <WidgetFrame
      title="Priorities"
      subtitle="What deserves attention next."
      action={<Link to="/tasks" className="text-[12px] text-[var(--text-secondary)] hover:text-[var(--text)]">View all</Link>}
    >
      {items.length === 0 ? (
        <div className="flex h-full min-h-[140px] flex-col items-start justify-center">
          <p className="text-[14px] text-[var(--text-secondary)]">No open tasks.</p>
          <p className="mt-1 text-[12px] text-[var(--text-muted)]">Use quick capture to add what matters.</p>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border-subtle)]">
          {items.map((task) => {
            const overdue = task.dueDate ? isBefore(task.dueDate, todayISO()) : false
            return (
              <li key={task.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                <button
                  onClick={async () => {
                    await tasksRepository.toggleDone(task.id)
                    await refresh()
                    window.dispatchEvent(new CustomEvent('utra:data-changed'))
                  }}
                  className="mt-0.5 text-[var(--text-muted)] hover:text-[var(--text)]"
                  aria-label={`Complete ${task.title}`}
                >
                  {task.status === 'done' ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-[13px] text-[var(--text)]">{task.title}</p>
                    <span className={cn(
                      'shrink-0 text-[10px] uppercase tracking-[0.06em]',
                      task.priority === 'urgent' ? 'text-[#E7A0A0]' :
                      task.priority === 'high' ? 'text-[#E3C98F]' :
                      'text-[var(--text-muted)]'
                    )}>{task.priority !== 'medium' && task.priority !== 'low' ? task.priority : ''}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                    {task.dueDate ? (
                      <span className={cn('inline-flex items-center gap-1', overdue && 'text-[#E7A0A0]')}>
                        <Clock size={11} />
                        {overdue ? `Overdue · ${relativeDayLabel(task.dueDate)}` : relativeDayLabel(task.dueDate)}
                      </span>
                    ) : (
                      <span>No due date</span>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </WidgetFrame>
  )
}
