import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Flame, FolderKanban, ChevronRight } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { tasksRepository } from '@/core/repositories/tasks'
import { projectsRepository } from '@/core/repositories/projects'
import { habitsRepository } from '@/core/repositories/habits'
import { db } from '@/core/database/db'
import { calculateStreak, calculateConsistency, getHabitDayStatus, isHabitScheduledOn } from '@/core/analytics/habits'
import { calculateObjectiveProgress, calculateProjectProgress } from '@/core/analytics/objectives'
import { todayISO, formatDateMedium } from '@/lib/date'
import type { Objective } from '@/types'
import { cn } from '@/lib/cn'
import { ActivityHeatmap } from '@/components/charts/ActivityHeatmap'

export function ProgressPage() {
  const settings = useAppStore((s) => s.settings)
  const spaceId = settings?.activeSpaceId
  const spaces = useAppStore((s) => s.spaces)
  const activeSpace = spaces.find((s) => s.id === spaceId) ?? spaces[0]

  const { data: tasks } = useRepoQuery(() => (spaceId ? tasksRepository.listBySpace(spaceId) : Promise.resolve([])), [spaceId])
  const { data: projects } = useRepoQuery(() => (spaceId ? projectsRepository.listBySpace(spaceId) : Promise.resolve([])), [spaceId])
  const { data: habits } = useRepoQuery(() => (spaceId ? habitsRepository.listBySpace(spaceId) : Promise.resolve([])), [spaceId])
  const { data: objectives } = useRepoQuery(async () => (spaceId ? db.objectives.where('spaceId').equals(spaceId).toArray() : [] as Objective[]), [spaceId])
  const habitIds = useMemo(() => (habits ?? []).map((h) => h.id), [habits])
  const { data: habitEntries } = useRepoQuery(async () => {
    if (habitIds.length === 0) return []
    const all = await Promise.all(habitIds.map((id) => habitsRepository.listEntries(id)))
    return all.flat()
  }, [habitIds.join(',')])
  const { data: milestones } = useRepoQuery(async () => {
    if (!spaceId) return []
    const objs = await db.objectives.where('spaceId').equals(spaceId).toArray()
    const lists = await Promise.all(objs.map((o) => db.milestones.where('objectiveId').equals(o.id).toArray()))
    return lists.flat()
  }, [spaceId])
  const { data: activity } = useRepoQuery(async () => {
    if (!spaceId) return []
    return (await db.activityEvents.where('spaceId').equals(spaceId).toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8)
  }, [spaceId])
  const { data: activityAll } = useRepoQuery(async () => {
    if (!spaceId) return []
    return db.activityEvents.where('spaceId').equals(spaceId).toArray()
  }, [spaceId])

  const today = todayISO()
  const habitItems = (habits ?? []).filter((h) => !h.archived)
  const todayHabits = habitItems.filter((h) => isHabitScheduledOn(h, today))
  const doneToday = todayHabits.filter((h) => getHabitDayStatus(h, habitEntries ?? [], today, today) === 'completed').length
  const activeProjects = (projects ?? []).filter((p) => p.status === 'active').slice(0, 4)
  const activeObjectives = (objectives ?? []).filter((o) => o.status === 'active').slice(0, 4)
  const openTasks = (tasks ?? []).filter((t) => !t.parentTaskId && t.status !== 'done').length
  const doneTasks = (tasks ?? []).filter((t) => !t.parentTaskId && t.status === 'done').length

  const heatmapData = useMemo(() => {
    const map: Record<string, number> = {}
    for (const e of (activityAll ?? [])) {
      const d = (e.createdAt ?? '').slice(0, 10)
      if (d) map[d] = (map[d] ?? 0) + 1
    }
    for (const e of (habitEntries ?? [])) {
      const d = e.date
      if (d && (e.value ?? 0) > 0) map[d] = (map[d] ?? 0) + 1
    }
    for (const t of (tasks ?? [])) {
      if (t.completedAt) { const d = t.completedAt.slice(0,10); if (d) map[d] = (map[d] ?? 0) + 1 }
    }
    return map
  }, [activityAll, habitEntries, tasks])

  return (
    <div className="pb-4">
      <PageHeader
        eyebrow={activeSpace ? `Space · ${activeSpace.name}` : 'Workspace'}
        title="Progress"
        subtitle="A focused view of consistency, outcomes, and momentum."
      />

      <div className="grid grid-cols-2 gap-3">
        <Metric label="Habits today" value={`${doneToday}/${todayHabits.length}`} note={todayHabits.length === 0 ? 'No habits scheduled' : 'Completed today'} />
        <Metric label="Tasks" value={`${doneTasks}`} note={`${openTasks} still open`} />
      </div>

      <section className="mt-6">
        <ActivityHeatmap data={heatmapData} days={140} title="Activity" />
      </section>

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[14px] font-medium text-[var(--text)]">Habits</h2>
          <Link to="/habits" className="text-[12px] text-[var(--text-muted)] hover:text-[var(--text)]">View all</Link>
        </div>
        <div className="space-y-2">
          {habitItems.length === 0 ? <EmptyCard text="No habits yet. Create one to start tracking consistency." /> : habitItems.slice(0, 4).map((habit) => {
            const entries = (habitEntries ?? []).filter((e) => e.habitId === habit.id)
            const streak = calculateStreak(habit, entries, today)
            const consistency = calculateConsistency(habit, entries, 30, today)
            const status = getHabitDayStatus(habit, entries, today, today)
            return (
              <Link key={habit.id} to={`/habits?habit=${habit.id}`} className="flex items-center gap-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-3">
                <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px]', status === 'completed' ? 'bg-[rgba(145,170,150,0.12)] text-[var(--success)]' : 'bg-[rgba(255,255,255,0.03)] text-[var(--text-muted)]')}>
                  <Flame size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] text-[var(--text)]">{habit.name}</div>
                  <div className="mt-0.5 text-[12px] text-[var(--text-muted)]">{streak} day streak · {consistency.rate}% (30d)</div>
                </div>
                <span className={cn('text-[11px]', status === 'completed' ? 'text-[var(--success)]' : status === 'skipped' ? 'text-[var(--warn)]' : 'text-[var(--text-muted)]')}>
                  {status === 'completed' ? 'Done' : status === 'skipped' ? 'Skipped' : isHabitScheduledOn(habit, today) ? 'Today' : 'Off'}
                </span>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[14px] font-medium text-[var(--text)]">Objectives</h2>
          <Link to="/objectives" className="text-[12px] text-[var(--text-muted)] hover:text-[var(--text)]">View all</Link>
        </div>
        <div className="space-y-2">
          {activeObjectives.length === 0 ? <EmptyCard text="No active objectives." /> : activeObjectives.map((obj) => {
            const entriesByHabit = (habitEntries ?? []).reduce<Record<string, any[]>>((acc, e) => { (acc[e.habitId] ??= []).push(e); return acc }, {})
            const progress = calculateObjectiveProgress({
              objective: obj,
              milestones: (milestones ?? []).filter((m) => m.objectiveId === obj.id),
              tasks: tasks ?? [],
              projects: projects ?? [],
              habits: habitItems,
              entriesByHabit,
              today,
            })
            return (
              <Link key={obj.id} to={`/objectives/${obj.id}`} className="block rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-[14px] text-[var(--text)]">{obj.title}</div>
                    <div className="mt-0.5 text-[12px] text-[var(--text-muted)] capitalize">{progress.source.replace('_', ' ')}</div>
                  </div>
                  <div className="shrink-0 text-[13px] tabular-nums text-[var(--text-secondary)]">{progress.pct}%</div>
                </div>
                <div className="mt-3 h-1.5 rounded-full bg-[#23272D]"><div className="h-1.5 rounded-full bg-[var(--champagne)]" style={{ width: `${progress.pct}%` }} /></div>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[14px] font-medium text-[var(--text)]">Active projects</h2>
          <Link to="/projects" className="text-[12px] text-[var(--text-muted)] hover:text-[var(--text)]">View all</Link>
        </div>
        <div className="space-y-2">
          {activeProjects.length === 0 ? <EmptyCard text="No active projects." /> : activeProjects.map((project) => {
            const progress = calculateProjectProgress(project, tasks ?? [])
            return (
              <Link key={project.id} to={`/projects/${project.id}`} className="flex items-center gap-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[rgba(255,255,255,0.03)] text-[var(--text-muted)]"><FolderKanban size={16} /></div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] text-[var(--text)]">{project.name}</div>
                  <div className="mt-0.5 text-[12px] text-[var(--text-muted)]">{progress.done}/{progress.total} tasks done</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] tabular-nums text-[var(--text-secondary)]">{progress.pct}%</span>
                  <ChevronRight size={15} className="text-[var(--text-muted)]" />
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[14px] font-medium text-[var(--text)]">Recent activity</h2>
          <Link to="/activity" className="text-[12px] text-[var(--text-muted)] hover:text-[var(--text)]">Open</Link>
        </div>
        <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
          {(activity ?? []).length === 0 ? <div className="px-4 py-4 text-[13px] text-[var(--text-muted)]">No activity yet.</div> : (activity ?? []).map((e, idx) => (
            <div key={e.id} className={cn('flex items-start gap-3 px-4 py-3', idx > 0 && 'border-t border-[var(--border-subtle)]')}>
              <div className="mt-1 h-1.5 w-1.5 rounded-full bg-[#7A808A]" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] text-[var(--text-secondary)] capitalize">{e.type.replace(/[._]/g, ' ')}</p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{formatDateMedium(e.createdAt.slice(0, 10))}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-4">
      <div className="text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">{label}</div>
      <div className="mt-2 text-[24px] font-semibold tracking-[-0.02em] text-[var(--text)] tabular-nums">{value}</div>
      <div className="mt-1 text-[12px] text-[var(--text-muted)]">{note}</div>
    </div>
  )
}

function EmptyCard({ text }: { text: string }) {
  return <div className="rounded-[12px] border border-dashed border-[var(--border)] px-4 py-4 text-[13px] text-[var(--text-muted)]">{text}</div>
}
