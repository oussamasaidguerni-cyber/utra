import { useMemo } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { WidgetFrame } from '../WidgetFrame'
import type { WidgetRenderProps } from '../registry'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { tasksRepository } from '@/core/repositories/tasks'
import { addDays, formatDateShort, todayISO } from '@/lib/date'

function numberOf(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

export function TaskCompletionWidget({ widget }: WidgetRenderProps) {
  const settings = useAppStore((s) => s.settings)
  const spaceId = settings?.activeSpaceId
  const days = Math.max(3, Math.min(90, numberOf(widget.settings.days, 14)))

  const { data: tasks } = useRepoQuery(
    () => (spaceId ? tasksRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )

  const series = useMemo(() => {
    const all = tasks ?? []
    const result: Array<{ date: string; count: number }> = []
    for (let offset = days - 1; offset >= 0; offset--) {
      const date = addDays(todayISO(), -offset)
      const count = all.filter((task) => task.completedAt?.slice(0, 10) === date).length
      result.push({ date, count })
    }
    return result
  }, [tasks, days])

  const completed = series.reduce((sum, entry) => sum + entry.count, 0)
  const open = (tasks ?? []).filter((task) => task.status !== 'done' && task.status !== 'archived').length
  const best = Math.max(1, ...series.map((entry) => entry.count))

  return (
    <WidgetFrame
      title="Task completion"
      subtitle={`Last ${days} days of recorded completions.`}
      action={<Link to="/tasks" className="text-[12px] text-[var(--text-secondary)] hover:text-[var(--text)]">Open</Link>}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[26px] font-semibold tracking-[-0.02em] tabular-nums text-[var(--text)]">{completed}</p>
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">completed · {open} still open</p>
          </div>
          <CheckCircle2 size={18} className="text-[#A9D2B2]" />
        </div>

        {completed === 0 ? (
          <p className="mt-4 text-[12px] leading-6 text-[var(--text-muted)]">No tasks completed in this window yet. Completed tasks are counted from their real completion timestamps.</p>
        ) : (
          <div className="mt-4 flex flex-1 items-end gap-px">
            {series.map((entry) => (
              <div key={entry.date} className="group relative flex h-full min-w-0 flex-1 items-end">
                <div
                  className="w-full rounded-t-[1px] bg-[rgba(174,180,189,0.55)] transition-colors group-hover:bg-[#AEB4BD]"
                  style={{ height: `${Math.max(entry.count > 0 ? 4 : 1, (entry.count / best) * 100)}%` }}
                  title={`${formatDateShort(entry.date)}: ${entry.count} completed`}
                />
              </div>
            ))}
          </div>
        )}

        <div className="mt-2 flex justify-between text-[10px] text-[var(--text-muted)]">
          <span>{formatDateShort(series[0]?.date ?? todayISO())}</span>
          <span>Today</span>
        </div>
      </div>
    </WidgetFrame>
  )
}
