import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Circle, Flame, CalendarClock, Plus, ArrowRight, SkipForward, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { DashboardView } from '@/components/widgets/DashboardView'
import { GettingStarted } from './GettingStarted'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { tasksRepository } from '@/core/repositories/tasks'
import { habitsRepository } from '@/core/repositories/habits'
import { projectsRepository } from '@/core/repositories/projects'
import { journalRepository } from '@/core/repositories/journal'
import { notesRepository } from '@/core/repositories/knowledge'
import { transactionsRepository } from '@/core/repositories/finance'
import { db } from '@/core/database/db'
import { todayISO, formatDateMedium, addDays } from '@/lib/date'
import { getHabitDayStatus, isHabitScheduledOn } from '@/core/analytics/habits'
import { parseAmountToMinor } from '@/lib/money'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Dialog } from '@/components/ui/Dialog'
import type { Priority, Task } from '@/types'

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

const priorityTone: Record<Priority, string> = {
  urgent: 'text-[#D89A9A]',
  high: 'text-[var(--warn)]',
  medium: 'text-[var(--text-secondary)]',
  low: 'text-[var(--text-muted)]',
}

export function OverviewPage() {
  const spaces = useAppStore((s) => s.spaces)
  const settings = useAppStore((s) => s.settings)
  const workspace = useAppStore((s) => s.workspace)
  const setActiveSpace = useAppStore((s) => s.setActiveSpace)
  const spaceId = settings?.activeSpaceId
  const activeSpace = spaces.find((s) => s.id === spaceId) ?? spaces[0]
  const today = todayISO()

  const { data: tasks, refresh: refreshTasks } = useRepoQuery(() => (spaceId ? tasksRepository.listBySpace(spaceId) : Promise.resolve([])), [spaceId])
  const { data: habits } = useRepoQuery(() => (spaceId ? habitsRepository.listBySpace(spaceId) : Promise.resolve([])), [spaceId])
  const habitIds = useMemo(() => (habits ?? []).map((h) => h.id), [habits])
  const { data: habitEntries, refresh: refreshEntries } = useRepoQuery(async () => {
    if (habitIds.length === 0) return []
    const all = await Promise.all(habitIds.map((id) => habitsRepository.listEntries(id)))
    return all.flat()
  }, [habitIds.join(',')])

  const rootTasks = useMemo(() => (tasks ?? []).filter((t) => !t.parentTaskId), [tasks])
  const openTasks = rootTasks.filter((t) => t.status !== 'done')
  const doneToday = rootTasks.filter((t) => t.status === 'done' && t.completedAt?.slice(0, 10) === today)
  const dueSoon = useMemo(() => {
    const end = addDays(today, 7)
    return rootTasks
      .filter((t) => t.status !== 'done' && t.dueDate && t.dueDate >= today && t.dueDate <= end)
      .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''))
      .slice(0, 5)
  }, [rootTasks, today])
  const priorities = useMemo(() => {
    const rank: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 }
    return [...openTasks]
      .sort((a, b) => {
        const dueA = a.dueDate ?? '9999-99-99'
        const dueB = b.dueDate ?? '9999-99-99'
        return (a.dueDate === today ? -1 : 0) - (b.dueDate === today ? -1 : 0) || dueA.localeCompare(dueB) || rank[a.priority] - rank[b.priority]
      })
      .slice(0, 5)
  }, [openTasks, today])

  const todayHabits = useMemo(() => (habits ?? []).filter((h) => !h.archived && isHabitScheduledOn(h, today)), [habits, today])
  const habitDoneToday = todayHabits.filter((h) => getHabitDayStatus(h, habitEntries ?? [], today, today) === 'completed').length

  const [capture, setCapture] = useState('')
  const [captureKind, setCaptureKind] = useState<'task' | 'note' | 'journal' | 'expense'>('task')
  const [captureSaving, setCaptureSaving] = useState(false)
  const [captureMsg, setCaptureMsg] = useState<string | null>(null)
  const [customizeOpen, setCustomizeOpen] = useState(false)
  const defaultSections = { priorities: true, habits: true, upcoming: true, capture: true }
  const [sections, setSections] = useState(defaultSections)
  useEffect(() => {
    const raw = localStorage.getItem('utra.mobile.home.sections')
    if (!raw) return
    try { setSections({ ...defaultSections, ...JSON.parse(raw) }) } catch {}
  }, [])
  function toggleSection(key: keyof typeof defaultSections) {
    setSections((prev) => {
      const next = { ...prev, [key]: !prev[key] }
      localStorage.setItem('utra.mobile.home.sections', JSON.stringify(next))
      return next
    })
  }

  async function toggleTask(task: Task) {
    await tasksRepository.toggleDone(task.id)
    await refreshTasks()
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }

  async function markHabit(habitId: string) {
    const entry = (habitEntries ?? []).find((e) => e.habitId === habitId && e.date === today)
    const habit = (habits ?? []).find((h) => h.id === habitId)
    const target = habit?.target ?? 1
    if (entry && entry.value !== -1 && entry.value >= target) await habitsRepository.clearEntry(habitId, today)
    else await habitsRepository.recordEntry(habitId, target, today)
    await refreshEntries()
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }

  async function skipHabit(habitId: string) {
    const entry = (habitEntries ?? []).find((e) => e.habitId === habitId && e.date === today)
    if (entry?.value === -1) await habitsRepository.clearEntry(habitId, today)
    else await habitsRepository.skipEntry(habitId, today)
    await refreshEntries()
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }

  async function quickCapture() {
    if (!workspace || !spaceId || !capture.trim()) return
    setCaptureSaving(true); setCaptureMsg(null)
    try {
      if (captureKind === 'task') {
        await tasksRepository.create({ workspaceId: workspace.id, spaceId, title: capture.trim() })
        setCaptureMsg('Task added.')
      } else if (captureKind === 'note') {
        await notesRepository.create({ workspaceId: workspace.id, spaceId, title: capture.trim().slice(0, 80) || 'Quick note', content: capture.trim() })
        setCaptureMsg('Note saved.')
      } else if (captureKind === 'journal') {
        await journalRepository.create({ workspaceId: workspace.id, spaceId, date: today, content: capture.trim() })
        setCaptureMsg('Journal entry saved.')
      } else {
        const minor = parseAmountToMinor(capture)
        if (minor === null || minor <= 0) { setCaptureMsg('Enter a valid amount.'); return }
        await transactionsRepository.create({ workspaceId: workspace.id, spaceId, type: 'expense', amountMinor: minor, currency: settings?.currency ?? 'USD', date: today, note: 'Quick capture' })
        setCaptureMsg('Expense recorded.')
      }
      setCapture('')
      await refreshTasks()
      window.dispatchEvent(new CustomEvent('utra:data-changed'))
    } finally {
      setCaptureSaving(false)
    }
  }

  return (
    <div>
      {/* Mobile home */}
      <div className="md:hidden">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">{greeting()}</p>
            <h1 className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-[var(--text)]">Today</h1>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">{formatDateMedium(today)}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {spaces.length > 1 ? (
              <div className="w-[120px]">
                <Select value={spaceId ?? ''} onChange={(e) => void setActiveSpace(e.target.value)} aria-label="Switch space">
                  {spaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </div>
            ) : null}
            <button onClick={() => setCustomizeOpen(true)} className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text)]" aria-label="Customize home">
              <SlidersHorizontal size={15} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <SummaryCard label="Done today" value={String(doneToday.length)} note={`${openTasks.length} remaining`} />
          <SummaryCard label="Habits" value={`${habitDoneToday}/${todayHabits.length}`} note={todayHabits.length === 0 ? 'None scheduled' : 'completed today'} />
          <SummaryCard label="Due soon" value={String(dueSoon.length)} note="next 7 days" />
          <SummaryCard label="Open tasks" value={String(openTasks.length)} note={activeSpace?.name ?? 'workspace'} />
        </div>

        {sections.priorities && <section className="mt-7">
          <SectionHead title="Today's priorities" action={<Link to="/tasks" className="text-[12px] text-[var(--text-muted)]">All tasks</Link>} />
          <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
            {priorities.length === 0 ? (
              <div className="px-4 py-5 text-[13px] text-[var(--text-muted)]">No open tasks. Capture what matters next.</div>
            ) : priorities.map((task, idx) => (
              <div key={task.id} className={cn('flex items-start gap-3 px-4 py-3.5', idx > 0 && 'border-t border-[var(--border-subtle)]')}>
                <button onClick={() => void toggleTask(task)} className="mt-0.5 shrink-0 text-[var(--text-muted)] hover:text-[var(--text)]" aria-label={task.status === 'done' ? 'Mark incomplete' : 'Mark complete'}>
                  {task.status === 'done' ? <CheckCircle2 size={20} className="text-[var(--success)]" /> : <Circle size={20} />}
                </button>
                <Link to={`/tasks/${task.id}`} className="min-w-0 flex-1">
                  <div className="text-[14px] leading-6 text-[var(--text)]">{task.title}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                    <span className={priorityTone[task.priority]}>{task.priority}</span>
                    {task.dueDate ? <span className={task.dueDate < today ? 'text-[#D89A9A]' : ''}>{task.dueDate === today ? 'Today' : formatDateMedium(task.dueDate)}</span> : null}
                  </div>
                </Link>
              </div>
            ))}
          </div>
        </section>}

        {sections.habits && <section className="mt-7">
          <SectionHead title="Daily habits" action={<Link to="/habits" className="text-[12px] text-[var(--text-muted)]">All habits</Link>} />
          <div className="space-y-2">
            {todayHabits.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-[var(--border)] px-4 py-5 text-[13px] text-[var(--text-muted)]">No habits scheduled for today.</div>
            ) : todayHabits.map((habit) => {
              const status = getHabitDayStatus(habit, habitEntries ?? [], today, today)
              const done = status === 'completed'
              const skipped = status === 'skipped'
              return (
                <div key={habit.id} className="flex items-center gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-3.5">
                  <button onClick={() => void markHabit(habit.id)} className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full border', done ? 'border-[rgba(145,170,150,0.5)] bg-[rgba(145,170,150,0.14)] text-[var(--success)]' : 'border-[var(--border)] text-[var(--text-muted)]')} aria-label="Complete habit">
                    {done ? <CheckCircle2 size={18} /> : <Flame size={16} />}
                  </button>
                  <Link to={`/habits?habit=${habit.id}`} className="min-w-0 flex-1">
                    <div className="truncate text-[14px] text-[var(--text)]">{habit.name}</div>
                    <div className="mt-0.5 text-[12px] text-[var(--text-muted)]">{done ? 'Completed' : skipped ? 'Skipped today' : 'Scheduled today'}</div>
                  </Link>
                  <button onClick={() => void skipHabit(habit.id)} className={cn('inline-flex h-9 w-9 items-center justify-center rounded-[8px]', skipped ? 'text-[var(--warn)] bg-[rgba(209,177,126,0.1)]' : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]')} aria-label={skipped ? 'Undo skip' : 'Skip habit'}>
                    {skipped ? <RotateCcw size={16} /> : <SkipForward size={16} />}
                  </button>
                </div>
              )
            })}
          </div>
        </section>}

        {sections.upcoming && <section className="mt-7">
          <SectionHead title="Upcoming" action={<Link to="/tasks" className="text-[12px] text-[var(--text-muted)]">See schedule</Link>} />
          <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
            {dueSoon.length === 0 ? (
              <div className="px-4 py-5 text-[13px] text-[var(--text-muted)]">No upcoming deadlines in the next 7 days.</div>
            ) : dueSoon.map((task, idx) => (
              <Link key={task.id} to={`/tasks/${task.id}`} className={cn('flex items-center gap-3 px-4 py-3.5', idx > 0 && 'border-t border-[var(--border-subtle)]')}>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[rgba(255,255,255,0.03)] text-[var(--text-muted)]"><CalendarClock size={16} /></div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] text-[var(--text)]">{task.title}</div>
                  <div className="mt-0.5 text-[12px] text-[var(--text-muted)]">{formatDateMedium(task.dueDate!)}</div>
                </div>
                <ArrowRight size={15} className="shrink-0 text-[var(--text-muted)]" />
              </Link>
            ))}
          </div>
        </section>}

        {sections.capture && <section className="mt-7">
          <SectionHead title="Quick capture" />
          <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4">
            <div className="mb-3">
              <Select value={captureKind} onChange={(e) => setCaptureKind(e.target.value as any)}>
                <option value="task">Task</option>
                <option value="note">Note</option>
                <option value="journal">Journal</option>
                <option value="expense">Expense amount</option>
              </Select>
            </div>
            <div className="flex gap-2">
              <Input value={capture} onChange={(e) => setCapture(e.target.value)} placeholder={captureKind === 'task' ? 'Add a task...' : captureKind === 'note' ? 'Write a quick note...' : captureKind === 'journal' ? 'A quick journal line...' : 'Amount (e.g. 12.50)'} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void quickCapture() } }} />
              <Button variant="primary" onClick={() => void quickCapture()} disabled={captureSaving || !capture.trim()}><Plus size={15} /></Button>
            </div>
            {captureMsg ? <p className="mt-2 text-[12px] text-[var(--text-muted)]">{captureMsg}</p> : null}
          </div>
        </section>}

        <div className="mt-8">
          <GettingStarted />
        </div>

        <Dialog open={customizeOpen} onClose={() => setCustomizeOpen(false)} title="Customize Home" description="Choose which sections appear on your mobile home screen.">
          <div className="space-y-3">
            {([
              ['priorities', 'Today\'s priorities'],
              ['habits', 'Daily habits'],
              ['upcoming', 'Upcoming'],
              ['capture', 'Quick capture'],
            ] as const).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-3 rounded-[8px] border border-[var(--border-subtle)] px-3 py-3">
                <span className="text-[14px] text-[var(--text)]">{label}</span>
                <input type="checkbox" checked={sections[key]} onChange={() => toggleSection(key)} className="accent-[#D6D9DE] h-4 w-4" />
              </label>
            ))}
          </div>
          <div className="mt-5 flex justify-end">
            <Button variant="primary" onClick={() => setCustomizeOpen(false)}>Done</Button>
          </div>
        </Dialog>
      </div>

      {/* Desktop */}
      <div className="hidden md:block">
        <PageHeader
          eyebrow={activeSpace ? `Space · ${activeSpace.name}` : 'Workspace'}
          title="Overview"
          subtitle="A clear view of what matters right now — across tasks, habits, projects, and activity."
        />
        <GettingStarted />
        <DashboardView />
      </div>
    </div>
  )
}

function SummaryCard({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-[16px] bg-[rgba(255,255,255,0.035)] border border-[rgba(255,255,255,0.05)] px-4 py-4">
      <div className="text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">{label}</div>
      <div className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-[var(--text)] tabular-nums">{value}</div>
      <div className="mt-1 text-[12px] text-[var(--text-muted)]">{note}</div>
    </div>
  )
}

function SectionHead({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[15px] font-medium tracking-[-0.01em] text-[var(--text)]">{title}</h2>
      {action}
    </div>
  )
}
