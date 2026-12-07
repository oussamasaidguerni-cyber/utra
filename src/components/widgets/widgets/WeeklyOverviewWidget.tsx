import { useMemo } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { WidgetFrame } from '../WidgetFrame'
import type { WidgetRenderProps } from '../registry'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { tasksRepository } from '@/core/repositories/tasks'
import { habitsRepository } from '@/core/repositories/habits'
import { journalRepository } from '@/core/repositories/journal'
import { isHabitCompletedOn, isHabitScheduledOn } from '@/core/analytics/habits'
import { addDays, parseISODate, startOfWeek, toISODate, todayISO } from '@/lib/date'

export function WeeklyOverviewWidget(_props: WidgetRenderProps) {
  const settings = useAppStore((s) => s.settings)
  const spaceId = settings?.activeSpaceId
  const weekStartsOn = settings?.weekStartsOn ?? 1

  const { data } = useRepoQuery(async () => {
    if (!spaceId) return { tasks: [], habits: [], entries: [], journal: [] }
    const [tasks, habits, journal] = await Promise.all([
      tasksRepository.listBySpace(spaceId),
      habitsRepository.listBySpace(spaceId),
      journalRepository.listBySpace(spaceId),
    ])
    const entries = await habitsRepository.getEntriesForDate(habits.map((habit) => habit.id), todayISO())
    return { tasks, habits, entries, journal }
  }, [spaceId])

  const stats = useMemo(() => {
    const today = todayISO()
    const weekStart = toISODate(startOfWeek(parseISODate(today), weekStartsOn))
    const weekEnd = addDays(weekStart, 6)
    const tasks = data?.tasks ?? []
    const completed = tasks.filter((task) => {
      const day = task.completedAt?.slice(0, 10)
      return day ? day >= weekStart && day <= weekEnd : false
    }).length
    const dueThisWeek = tasks.filter(
      (task) => task.status !== 'done' && task.status !== 'archived' && task.dueDate && task.dueDate >= weekStart && task.dueDate <= weekEnd,
    ).length
    const habits = data?.habits ?? []
    const entries = data?.entries ?? []
    const scheduledToday = habits.filter((habit) => isHabitScheduledOn(habit, today))
    const habitsDone = scheduledToday.filter((habit) => isHabitCompletedOn(habit, entries, today)).length
    const journalThisWeek = (data?.journal ?? []).filter((entry) => entry.date >= weekStart && entry.date <= weekEnd).length
    return { weekStart, weekEnd, completed, dueThisWeek, habitsDone, habitsTotal: scheduledToday.length, journalThisWeek }
  }, [data, weekStartsOn])

  return (
    <WidgetFrame
      title="Weekly overview"
      subtitle={`${stats.weekStart} to ${stats.weekEnd}`}
      action={<Link to="/insights" className="inline-flex items-center gap-1 text-[12px] text-[var(--text-secondary)] hover:text-[var(--text)]">Insights <ArrowRight size={12} /></Link>}
    >
      <div className="grid h-full grid-cols-2 gap-3">
        <Link to="/tasks" className="flex flex-col justify-between rounded-[8px] border border-[var(--border-subtle)] p-3 hover:bg-[var(--surface)]">
          <span className="text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">Tasks done</span>
          <span className="text-[24px] font-semibold tabular-nums text-[var(--text)]">{stats.completed}</span>
          <span className="text-[11px] text-[var(--text-muted)]">this week</span>
        </Link>
        <Link to="/tasks" className="flex flex-col justify-between rounded-[8px] border border-[var(--border-subtle)] p-3 hover:bg-[var(--surface)]">
          <span className="text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">Due this week</span>
          <span className="text-[24px] font-semibold tabular-nums text-[var(--text)]">{stats.dueThisWeek}</span>
          <span className="text-[11px] text-[var(--text-muted)]">still open</span>
        </Link>
        <Link to="/habits" className="flex flex-col justify-between rounded-[8px] border border-[var(--border-subtle)] p-3 hover:bg-[var(--surface)]">
          <span className="text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">Habits today</span>
          <span className="text-[24px] font-semibold tabular-nums text-[var(--text)]">{stats.habitsDone}<span className="text-[14px] text-[var(--text-muted)]">/{stats.habitsTotal}</span></span>
          <span className="text-[11px] text-[var(--text-muted)]">scheduled completed</span>
        </Link>
        <Link to="/journal" className="flex flex-col justify-between rounded-[8px] border border-[var(--border-subtle)] p-3 hover:bg-[var(--surface)]">
          <span className="text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">Journal</span>
          <span className="text-[24px] font-semibold tabular-nums text-[var(--text)]">{stats.journalThisWeek}</span>
          <span className="text-[11px] text-[var(--text-muted)]">entries this week</span>
        </Link>
      </div>
    </WidgetFrame>
  )
}
