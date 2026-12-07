import { useMemo } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { WidgetFrame } from '../WidgetFrame'
import type { WidgetRenderProps } from '../registry'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { tasksRepository } from '@/core/repositories/tasks'
import { todayISO, formatDateLong } from '@/lib/date'

export function WelcomeWidget(_props: WidgetRenderProps) {
  const workspace = useAppStore((s) => s.workspace)
  const settings = useAppStore((s) => s.settings)
  const { data: tasks } = useRepoQuery(
    () => (settings?.activeSpaceId ? tasksRepository.listBySpace(settings.activeSpaceId) : Promise.resolve([])),
    [settings?.activeSpaceId],
  )

  const stats = useMemo(() => {
    const all = tasks ?? []
    const open = all.filter((t) => t.status !== 'done' && t.status !== 'archived')
    const doneToday = all.filter((t) => t.status === 'done' && t.completedAt?.startsWith(todayISO()))
    const dueToday = open.filter((t) => t.dueDate === todayISO())
    return { open: open.length, doneToday: doneToday.length, dueToday: dueToday.length }
  }, [tasks])

  return (
    <WidgetFrame
      title={workspace?.name ?? 'UTRA'}
      subtitle={formatDateLong(todayISO())}
      action={
        <Link to="/tasks" className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)] hover:text-[var(--text)]">
          Open tasks <ArrowRight size={13} />
        </Link>
      }
      className="overflow-hidden"
    >
      <div className="flex h-full flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">Personal operating system</p>
          <h2 className="mt-3 text-[24px] font-semibold tracking-[-0.02em] text-[var(--text)] sm:text-[30px]">
            Clarity across what matters.
          </h2>
          <p className="mt-3 max-w-xl text-[14px] leading-7 text-[var(--text-secondary)]">
            UTRA is your space to organize work, habits, goals, and reflection — without noise. Everything stays local, structured, and under your control.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-6 border-t border-[var(--border-subtle)] pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
          <div>
            <div className="text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">Open</div>
            <div className="mt-2 text-[28px] font-semibold tracking-[-0.02em] text-[var(--text)] tabular-nums">{stats.open}</div>
            <div className="mt-1 text-[12px] text-[var(--text-secondary)]">tasks in this space</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">Due today</div>
            <div className="mt-2 text-[28px] font-semibold tracking-[-0.02em] text-[var(--text)] tabular-nums">{stats.dueToday}</div>
            <div className="mt-1 text-[12px] text-[var(--text-secondary)]">need attention</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">Done</div>
            <div className="mt-2 text-[28px] font-semibold tracking-[-0.02em] text-[var(--text)] tabular-nums">{stats.doneToday}</div>
            <div className="mt-1 text-[12px] text-[var(--text-secondary)]">completed today</div>
          </div>
        </div>
      </div>
    </WidgetFrame>
  )
}
