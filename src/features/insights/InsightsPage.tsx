import { useMemo } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { PageHeader } from '@/components/ui/PageHeader'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { tasksRepository } from '@/core/repositories/tasks'
import { projectsRepository } from '@/core/repositories/projects'
import { habitsRepository } from '@/core/repositories/habits'
import { activityRepository } from '@/core/repositories/activity'
import { todayISO, addDays, formatDateShort, isBefore } from '@/lib/date'

function StatCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">{label}</p>
      <p className="mt-3 text-[30px] font-semibold tracking-[-0.02em] text-[var(--text)] tabular-nums">{value}</p>
      <p className="mt-2 text-[12px] leading-5 text-[var(--text-secondary)]">{detail}</p>
    </div>
  )
}

export function InsightsPage() {
  const workspace = useAppStore((s) => s.workspace)
  const settings = useAppStore((s) => s.settings)
  const spaceId = settings?.activeSpaceId
  const { data: tasks } = useRepoQuery(() => (spaceId ? tasksRepository.listBySpace(spaceId) : Promise.resolve([])), [spaceId])
  const { data: projects } = useRepoQuery(() => (spaceId ? projectsRepository.listBySpace(spaceId) : Promise.resolve([])), [spaceId])
  const { data: habits } = useRepoQuery(() => (spaceId ? habitsRepository.listBySpace(spaceId) : Promise.resolve([])), [spaceId])
  const { data: events } = useRepoQuery(() => (workspace ? activityRepository.listRecent(workspace.id, 200) : Promise.resolve([])), [workspace?.id])

  const stats = useMemo(() => {
    const all = tasks ?? []
    const open = all.filter((t) => t.status !== 'done' && t.status !== 'archived')
    const done = all.filter((t) => t.status === 'done')
    const overdue = open.filter((t) => t.dueDate && isBefore(t.dueDate, todayISO()))
    const rate = all.length > 0 ? Math.round((done.length / all.length) * 100) : 0
    const activeProjects = (projects ?? []).filter((p) => p.status === 'active').length
    const habitsCount = (habits ?? []).length
    return { total: all.length, open: open.length, done: done.length, overdue: overdue.length, rate, activeProjects, habitsCount }
  }, [tasks, projects, habits])

  const chartData = useMemo(() => {
    const days: { date: string; label: string; completed: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const date = addDays(todayISO(), -i)
      days.push({ date, label: formatDateShort(date), completed: 0 })
    }
    const map = new Map(days.map((d) => [d.date, d]))
    for (const e of events ?? []) {
      if (e.type === 'task.completed') {
        const day = e.createdAt.slice(0, 10)
        const bucket = map.get(day)
        if (bucket) bucket.completed += 1
      }
    }
    return days
  }, [events])

  const hasAnyData = (tasks ?? []).length > 0 || (projects ?? []).length > 0 || (habits ?? []).length > 0

  return (
    <div>
      <PageHeader eyebrow="Workspace" title="Insights" subtitle="Real measurements based on your recorded activity." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Completion rate" value={`${stats.rate}%`} detail={`${stats.done} of ${stats.total} tasks completed`} />
        <StatCard label="Open tasks" value={String(stats.open)} detail={stats.overdue > 0 ? `${stats.overdue} overdue` : 'No overdue tasks'} />
        <StatCard label="Active projects" value={String(stats.activeProjects)} detail="Projects currently marked active" />
        <StatCard label="Habits tracked" value={String(stats.habitsCount)} detail="Habits in this space" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
          <div className="mb-5">
            <h2 className="text-[15px] font-medium text-[var(--text)]">Tasks completed</h2>
            <p className="mt-1 text-[12px] text-[var(--text-muted)]">Last 7 days, based on recorded completion events.</p>
          </div>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#23272C" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#8A9099', fontSize: 12 }} axisLine={{ stroke: '#292D34' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#8A9099', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                  contentStyle={{ background: '#16191E', border: '1px solid #292D34', borderRadius: 8, color: '#F2F3F4' }}
                  labelStyle={{ color: '#9298A2' }}
                />
                <Bar dataKey="completed" fill="#AEB4BD" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
          <h2 className="text-[15px] font-medium text-[var(--text)]">How to read this</h2>
          <p className="mt-1 text-[12px] text-[var(--text-muted)]">UTRA shows transparent, record-based measurements.</p>
          <div className="mt-5 space-y-4 text-[13px] leading-6 text-[var(--text-secondary)]">
            <p><span className="text-[var(--text)]">Completion rate</span> is completed tasks divided by all tasks in the active space.</p>
            <p><span className="text-[var(--text)]">Overdue</span> counts open tasks with a due date before today.</p>
            <p><span className="text-[var(--text)]">Chart data</span> comes from task completion events, not estimates.</p>
            {!hasAnyData ? <p className="text-[var(--text-muted)]">Add tasks, projects, or habits to see meaningful insights here.</p> : null}
          </div>
        </div>
      </div>
    </div>
  )
}
