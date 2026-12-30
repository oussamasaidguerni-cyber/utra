import { useEffect, useMemo, useState } from 'react'
import { Plus, Flame, Check, ChevronLeft, ChevronRight, SkipForward, RotateCcw, MoreHorizontal, Pencil, Archive, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, TextArea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Badge } from '@/components/ui/Badge'
import { useSearchParams } from 'react-router-dom'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { habitsRepository } from '@/core/repositories/habits'
import type { HabitType } from '@/types'
import { todayISO, addDays, toISODate, formatDateMedium } from '@/lib/date'
import { confirmDialog } from '@/components/ui/ConfirmDialog'
import { toast } from '@/stores/toast-store'
import { cn } from '@/lib/cn'
import { calculateConsistency, calculateStreak, getHabitDayStatus, isHabitScheduledOn } from '@/core/analytics/habits'

const DAY_LABELS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']

function monthDays(year: number, month: number) {
  const first = new Date(year, month, 1)
  const start = new Date(first)
  start.setDate(first.getDate() - ((first.getDay() + 6) % 7)) // monday start
  const cells: Date[] = []
  for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); cells.push(d) }
  return cells
}

export function HabitsPage() {
  const workspace = useAppStore((s) => s.workspace)
  const settings = useAppStore((s) => s.settings)
  const spaceId = settings?.activeSpaceId
  const { data: habits, refresh } = useRepoQuery(
    () => (spaceId ? habitsRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )
  const habitIds = useMemo(() => (habits ?? []).map((h) => h.id), [habits])
  const { data: entries, refresh: refreshEntries } = useRepoQuery(async () => {
    if (habitIds.length === 0) return []
    const all = await Promise.all(habitIds.map((id) => habitsRepository.listEntries(id)))
    return all.flat()
  }, [habitIds.join(',')])

  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState<HabitType>('binary')
  const [target, setTarget] = useState('1')
  const [unit, setUnit] = useState('')
  const [scheduleKind, setScheduleKind] = useState<'daily' | 'weekly' | 'custom'>('daily')
  const [days, setDays] = useState<number[]>([1,2,3,4,5])
  const [saving, setSaving] = useState(false)
  const [monthCursor, setMonthCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [searchParams, setSearchParams] = useSearchParams()
  const [expandedHabitId, setExpandedHabitId] = useState<string | null>(searchParams.get('habit'))
  const [menuHabitId, setMenuHabitId] = useState<string | null>(null)
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null)

  useEffect(() => {
    const habitId = searchParams.get('habit')
    if (habitId) setExpandedHabitId(habitId)
    if (searchParams.get('new') === '1') {
      setOpen(true)
      const next = new URLSearchParams(searchParams)
      next.delete('new')
      setSearchParams(next, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const last7 = useMemo(() => {
    const res: string[] = []
    for (let i = 6; i >= 0; i--) res.push(addDays(todayISO(), -i))
    return res
  }, [])

  function openCreate() {
    setEditingHabitId(null)
    setName(''); setDescription(''); setType('binary'); setTarget('1'); setUnit(''); setScheduleKind('daily'); setDays([1,2,3,4,5])
    setOpen(true)
  }

  function openEdit(habit: any) {
    setEditingHabitId(habit.id)
    setName(habit.name || '')
    setDescription(habit.description || '')
    setType(habit.type || 'binary')
    setTarget(String(habit.target ?? 1))
    setUnit(habit.unit || '')
    setScheduleKind((habit.schedule?.kind ?? 'daily') as any)
    setDays(Array.isArray(habit.schedule?.days) ? habit.schedule.days : [1,2,3,4,5])
    setOpen(true)
  }

  async function create() {
    if (!workspace || !spaceId || !name.trim()) return
    setSaving(true)
    try {
      const schedule = scheduleKind === 'daily' ? { kind: 'daily' as const } : { kind: scheduleKind, days }
      if (editingHabitId) {
        await habitsRepository.update(editingHabitId, {
          name,
          description,
          type,
          target: type === 'binary' ? 1 : Number(target) || 1,
          unit: type === 'binary' ? undefined : (unit || undefined),
          schedule,
          scheduleEffectiveDate: todayISO(),
        })
        toast('Habit updated')
      } else {
        await habitsRepository.create({
          workspaceId: workspace.id,
          spaceId,
          name,
          description,
          type,
          target: type === 'binary' ? 1 : Number(target) || 1,
          unit: type === 'binary' ? undefined : (unit || undefined),
          schedule,
        })
        toast('Habit created')
      }
      setEditingHabitId(null)
      setName(''); setDescription(''); setType('binary'); setTarget('1'); setUnit(''); setScheduleKind('daily'); setDays([1,2,3,4,5]); setOpen(false)
      await refresh()
      window.dispatchEvent(new CustomEvent('utra:data-changed'))
    } finally { setSaving(false) }
  }

  async function mark(habitId: string, value: number) {
    await habitsRepository.recordEntry(habitId, value, todayISO())
    await refreshEntries()
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }

  async function clearToday(habitId: string) {
    await habitsRepository.clearEntry(habitId, todayISO())
    await refreshEntries()
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }

  async function skipToday(habitId: string) {
    const alreadySkipped = (entries ?? []).some((e) => e.habitId === habitId && e.date === todayISO() && e.value === -1)
    if (alreadySkipped) await clearToday(habitId)
    else {
      await habitsRepository.skipEntry(habitId, todayISO())
      await refreshEntries()
      window.dispatchEvent(new CustomEvent('utra:data-changed'))
    }
  }

  async function archiveHabit(habit: any) {
    await habitsRepository.update(habit.id, { archived: true })
    setMenuHabitId(null)
    await refresh(); window.dispatchEvent(new CustomEvent('utra:data-changed'))
    toast('Habit archived', {
      actionLabel: 'Undo',
      onAction: async () => { await habitsRepository.update(habit.id, { archived: false }); await refresh(); window.dispatchEvent(new CustomEvent('utra:data-changed')) },
    })
  }

  async function deleteHabit(habit: any) {
    const ok = await confirmDialog({
      title: 'Delete habit permanently',
      description: `Delete "${habit.name}"? This will permanently remove the habit and its historical entries from this device. If you may want the history later, use Archive instead.`,
      confirmLabel: 'Delete habit',
      tone: 'danger',
    })
    if (!ok) return
    const snapshot = await habitsRepository.remove(habit.id)
    setMenuHabitId(null)
    await refresh(); await refreshEntries(); window.dispatchEvent(new CustomEvent('utra:data-changed'))
    if (snapshot) {
      toast('Habit deleted', {
        tone: 'danger',
        actionLabel: 'Undo',
        onAction: async () => { await habitsRepository.restore(snapshot); await refresh(); await refreshEntries(); window.dispatchEvent(new CustomEvent('utra:data-changed')) },
      })
    }
  }

  function toggleDay(day: number) {
    setDays((prev) => prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort())
  }

  const items = habits ?? []
  const allEntries = entries ?? []

  return (
    <div>
      <PageHeader eyebrow="Workspace" title="Habits" subtitle="Track consistency with flexible schedules and honest history." actions={<Button variant="primary" onClick={openCreate}><Plus size={15} />New habit</Button>} />
      {items.length === 0 ? (
        <EmptyState icon={<Flame size={22} />} title="No habits yet" description="Create a habit to start tracking consistency in this space. Missed days are not auto-marked as failed." action={<Button variant="primary" onClick={openCreate}><Plus size={15} />Create habit</Button>} />
      ) : (
        <div className="space-y-4">
          {items.map((habit) => {
            const habitEntries = allEntries.filter((e) => e.habitId === habit.id)
            const targetVal = habit.target ?? 1
            const todayEntry = habitEntries.find((e) => e.date === todayISO())
            const todayVal = todayEntry?.value ?? 0
            const skippedToday = todayEntry?.value === -1
            const doneToday = !skippedToday && todayVal >= targetVal
            const streak = calculateStreak(habit, habitEntries, todayISO())
            const consistency = calculateConsistency(habit, habitEntries, 30, todayISO())
            const expanded = expandedHabitId === habit.id
            return (
              <div key={habit.id} className="rounded-[16px] border border-[rgba(255,255,255,0.06)] bg-[rgba(255,255,255,0.03)] p-4 sm:p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[15px] font-medium text-[var(--text)]">{habit.name}</h3>
                      <Badge tone="muted">{habit.type}</Badge>
                      <Badge tone="muted">{habit.schedule.kind === 'daily' ? 'Daily' : `${habit.schedule.kind}: ${(habit.schedule.days ?? []).map((d) => DAY_LABELS[d]).join(', ')}`}</Badge>
                    </div>
                    {habit.description ? <p className="mt-1 text-[13px] text-[var(--text-secondary)]">{habit.description}</p> : null}
                    <div className="mt-3 flex flex-wrap gap-4 text-[12px] text-[var(--text-muted)]">
                      <span>Streak: <span className="text-[var(--text-secondary)] tabular-nums">{streak} day{streak === 1 ? '' : 's'}</span></span>
                      <span>30-day consistency: <span className="text-[var(--text-secondary)] tabular-nums">{consistency.rate}%</span> <span className="text-[var(--text-muted)]">({consistency.completed}/{consistency.scheduled - consistency.skipped}{consistency.skipped > 0 ? ` · ${consistency.skipped} skipped` : ''})</span></span>
                      <span>Target: <span className="text-[var(--text-secondary)]">{targetVal}{habit.unit ? ` ${habit.unit}` : ''}</span></span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    {habit.type !== 'binary' ? (
                      <div className="flex items-center gap-2">
                        <Input type="number" min={0} value={String(todayVal)} onChange={(e) => void mark(habit.id, Number(e.target.value))} className="w-24 h-9" />
                        <span className="text-[12px] text-[var(--text-muted)] tabular-nums">/ {targetVal}{habit.unit ? ` ${habit.unit}` : ''}</span>
                      </div>
                    ) : (
                      <button onClick={() => void mark(habit.id, doneToday || skippedToday ? 0 : 1)} className={cn('inline-flex min-h-[40px] items-center gap-2 rounded-[8px] border px-3 py-2 text-[12px]', doneToday ? 'border-[rgba(145,170,150,0.45)] bg-[rgba(145,170,150,0.12)] text-[var(--success)]' : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]')}>
                        <Check size={14} />{doneToday ? 'Done today' : 'Mark today'}
                      </button>
                    )}
                    <button onClick={() => void skipToday(habit.id)} className={cn('inline-flex min-h-[40px] items-center gap-2 rounded-[8px] border px-3 py-2 text-[12px]', skippedToday ? 'border-[rgba(209,177,126,0.45)] bg-[rgba(209,177,126,0.1)] text-[var(--warn)]' : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]')}>
                      <SkipForward size={14} />{skippedToday ? 'Skipped' : 'Skip'}
                    </button>
                    {todayEntry ? (
                      <button onClick={() => void clearToday(habit.id)} className="inline-flex min-h-[40px] items-center gap-1 rounded-[8px] px-2 py-2 text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]" title="Clear today's record">
                        <RotateCcw size={13} />Clear
                      </button>
                    ) : null}
                    <Button size="sm" variant="ghost" onClick={() => setExpandedHabitId(expanded ? null : habit.id)}>{expanded ? 'Hide' : 'History'}</Button>
                    <div className="relative">
                      <button onClick={() => setMenuHabitId(menuHabitId === habit.id ? null : habit.id)} className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]" aria-label="Habit actions">
                        <MoreHorizontal size={16} />
                      </button>
                      {menuHabitId === habit.id && (
                        <>
                          <div className="fixed inset-0 z-20" onClick={() => setMenuHabitId(null)} />
                          <div className="absolute right-0 top-[calc(100%+6px)] z-30 min-w-[180px] rounded-[10px] border border-[var(--border)] bg-[rgba(23,25,27,0.96)] p-1.5 shadow-[var(--shadow-lg)] backdrop-blur-md animate-[fadeIn_.12s_ease-out]">
                            <button onClick={() => { openEdit(habit); setMenuHabitId(null) }} className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-[13px] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"><Pencil size={14} />Edit</button>
                            <button onClick={() => void archiveHabit(habit)} className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-[13px] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"><Archive size={14} />Archive</button>
                            <div className="my-1 h-px bg-[var(--border-subtle)]" />
                            <button onClick={() => void deleteHabit(habit)} className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-[13px] text-[#D89A9A] hover:bg-[rgba(199,127,127,0.08)]"><Trash2 size={14} />Delete permanently</button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
                  <p className="mb-2 text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">Last 7 days</p>
                  <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                    {last7.map((date) => {
                      const status = getHabitDayStatus(habit, habitEntries, date, todayISO())
                      const isToday = date === todayISO()
                      return (
                        <div key={date} className={cn('rounded-[6px] border px-2 py-2 text-center',
                          status === 'completed' ? 'border-[rgba(145,170,150,0.25)] bg-[rgba(145,170,150,0.08)]' :
                          status === 'missed' ? 'border-[rgba(199,127,127,0.2)] bg-[rgba(199,127,127,0.06)]' :
                          'border-[var(--border-subtle)] bg-[rgba(255,255,255,0.01)]')}>
                          <div className={cn('text-[10px]', isToday ? 'text-[var(--text)]' : 'text-[var(--text-muted)]')}>{date.slice(5)}</div>
                          <div className={cn('mt-1 text-[11px]',
                            status === 'completed' ? 'text-[var(--success)]' :
                            status === 'missed' ? 'text-[#D89A9A]' :
                            status === 'skipped' ? 'text-[var(--warn)]' :
                            'text-[var(--text-muted)]')}>
                            {status === 'completed' ? 'Done' : status === 'missed' ? 'Missed' : status === 'skipped' ? 'Skipped' : isHabitScheduledOn(habit, date) ? '—' : 'Off'}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <p className="mt-2 text-[11px] text-[var(--text-muted)]">Missed = scheduled but not recorded. No automatic failure record is stored. Skipped days are excluded from consistency.</p>
                  <div className="mt-5">
                    <p className="mb-2 text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">Last 12 weeks</p>
                    <div className="overflow-x-auto">
                      <div className="grid w-max grid-flow-col grid-rows-7 gap-1">
                        {Array.from({ length: 84 }).map((_, i) => {
                          const date = addDays(todayISO(), -(83 - i))
                          const status = getHabitDayStatus(habit, habitEntries, date, todayISO())
                          return (
                            <div
                              key={date}
                              title={`${formatDateMedium(date)}: ${status}`}
                              className={cn('h-3.5 w-3.5 rounded-[2px] border',
                                status === 'completed' ? 'border-[rgba(145,170,150,0.35)] bg-[rgba(145,170,150,0.55)]' :
                                status === 'skipped' ? 'border-[rgba(209,177,126,0.35)] bg-[rgba(209,177,126,0.35)]' :
                                status === 'missed' ? 'border-[rgba(212,106,106,0.25)] bg-[rgba(199,127,127,0.18)]' :
                                'border-[var(--border-subtle)] bg-[rgba(255,255,255,0.015)]')}
                            />
                          )
                        })}
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-3 text-[10px] text-[var(--text-muted)]">
                      <span><span className="text-[var(--success)]">■</span> Completed</span>
                      <span><span className="text-[var(--warn)]">■</span> Skipped</span>
                      <span><span className="text-[#D89A9A]">■</span> Missed</span>
                      <span><span className="text-[var(--text-muted)]">■</span> Unscheduled</span>
                    </div>
                  </div>
                </div>

                {expanded && (
                  <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
                    <div className="mb-4 rounded-[8px] border border-[var(--border-subtle)] p-3">
                      <p className="text-[12px] font-medium text-[var(--text)]">Schedule (versioned)</p>
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">Changing schedule creates a new version effective today. Past days keep their original schedule.</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <select
                          value={habit.schedule.kind}
                          onChange={async (e) => {
                            const kind = e.target.value as 'daily'|'weekly'|'custom'
                            const schedule = kind === 'daily' ? { kind } : { kind, days: habit.schedule.days ?? [1,2,3,4,5] }
                            await habitsRepository.update(habit.id, { schedule, scheduleEffectiveDate: todayISO() })
                            await refresh()
                          }}
                          className="h-8 rounded-[6px] border border-[var(--border)] bg-[var(--bg-tertiary)] px-2 text-[12px] text-[var(--text)]"
                        >
                          <option value="daily">Daily</option>
                          <option value="weekly">Weekly</option>
                          <option value="custom">Custom</option>
                        </select>
                        {habit.schedule.kind !== 'daily' && DAY_LABELS.map((label, idx) => {
                          const active = (habit.schedule.days ?? []).includes(idx)
                          return (
                            <button key={label} type="button" onClick={async () => {
                              const cur = habit.schedule.days ?? []
                              const nextDays = active ? cur.filter((d) => d !== idx) : [...cur, idx].sort()
                              await habitsRepository.update(habit.id, { schedule: { kind: habit.schedule.kind, days: nextDays }, scheduleEffectiveDate: todayISO() })
                              await refresh()
                            }} className={cn('rounded-[6px] border px-2 py-1 text-[11px]', active ? 'border-[#7A808A] bg-[var(--surface-hover)] text-[var(--text)]' : 'border-[var(--border-subtle)] text-[var(--text-muted)]')}>
                              {label}
                            </button>
                          )
                        })}
                      </div>
                      {(habit.scheduleVersions ?? []).length > 1 ? (
                        <div className="mt-3 space-y-1 border-t border-[var(--border-subtle)] pt-2">
                          <p className="text-[11px] text-[var(--text-muted)]">History</p>
                          {(habit.scheduleVersions ?? []).map((v) => (
                            <p key={v.effectiveDate} className="text-[11px] text-[var(--text-secondary)]">
                              From {formatDateMedium(v.effectiveDate)}: {v.schedule.kind}{v.schedule.days?.length ? ` (${v.schedule.days.map((d) => DAY_LABELS[d]).join(', ')})` : ''}
                            </p>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-3">
                      <div>
                        <p className="text-[13px] font-medium text-[var(--text)]">{monthCursor.toLocaleString(undefined, { month: 'long', year: 'numeric' })}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">Historical view uses the schedule that applied on each day.</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1))}><ChevronLeft size={14} /></Button>
                        <Button size="sm" variant="ghost" onClick={() => setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1))}><ChevronRight size={14} /></Button>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                    <div className="grid grid-cols-7 gap-1 min-w-[560px]">
                      {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((d) => <div key={d} className="px-1 py-1 text-center text-[10px] text-[var(--text-muted)]">{d}</div>)}
                      {monthDays(monthCursor.getFullYear(), monthCursor.getMonth()).map((day, i) => {
                        const iso = toISODate(day)
                        const inMonth = day.getMonth() === monthCursor.getMonth()
                        const status = getHabitDayStatus(habit, habitEntries, iso, todayISO())
                        const isToday = iso === todayISO()
                        return (
                          <div key={i} className={cn(
                            'rounded-[5px] border px-1 py-2 text-center min-h-[44px]',
                            !inMonth && 'opacity-40',
                            status === 'completed' ? 'border-[rgba(145,170,150,0.25)] bg-[rgba(127,176,138,0.10)]' :
                            status === 'missed' ? 'border-[rgba(199,127,127,0.18)] bg-[rgba(199,127,127,0.06)]' :
                            'border-[var(--border-subtle)] bg-transparent'
                          )} title={`${formatDateMedium(iso)}: ${status}`}>
                            <div className={cn('text-[10px]', isToday ? 'text-[var(--text)] font-semibold' : 'text-[var(--text-muted)]')}>{day.getDate()}</div>
                            <div className={cn('text-[9px] mt-0.5',
                              status === 'completed' ? 'text-[var(--success)]' :
                              status === 'missed' ? 'text-[#D89A9A]' :
                              status === 'skipped' ? 'text-[var(--warn)]' : 'text-[var(--text-muted)]')}>
                              {status === 'completed' ? '●' : status === 'missed' ? '○' : status === 'skipped' ? '◌' : ''}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-[var(--text-muted)]">
                      <span><span className="text-[var(--success)]">●</span> Completed</span>
                      <span><span className="text-[#D89A9A]">○</span> Missed (scheduled, not recorded)</span>
                      <span><span className="text-[var(--warn)]">◌</span> Skipped (explicit, excluded from consistency)</span>
                      <span><span className="text-[var(--text-muted)]">blank</span> Unscheduled/future</span>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <Dialog open={open} onClose={() => { setOpen(false); setEditingHabitId(null) }} title={editingHabitId ? 'Edit habit' : 'New habit'} description={editingHabitId ? 'Update habit details. Schedule changes are versioned from today.' : 'Define a habit and how it should be tracked.'} width="lg">
        <div className="space-y-4">
          <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Name</label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Read, Exercise, Study" autoFocus /></div>
          <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Description</label><TextArea value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[72px]" placeholder="Optional" /></div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Type</label>
              <Select value={type} onChange={(e) => setType(e.target.value as HabitType)}>
                <option value="binary">Binary</option><option value="numeric">Numeric</option><option value="duration">Duration</option>
              </Select>
            </div>
            <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Target</label><Input type="number" min={1} value={target} onChange={(e) => setTarget(e.target.value)} disabled={type === 'binary'} /></div>
            <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Unit</label><Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder={type === 'duration' ? 'min' : 'pages'} disabled={type === 'binary'} /></div>
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Schedule</label>
            <Select value={scheduleKind} onChange={(e) => setScheduleKind(e.target.value as any)}>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly (select days)</option>
              <option value="custom">Custom (select days)</option>
            </Select>
          </div>
          {scheduleKind !== 'daily' && (
            <div className="flex flex-wrap gap-2">
              {DAY_LABELS.map((label, idx) => (
                <button key={label} type="button" onClick={() => toggleDay(idx)} className={cn('rounded-[6px] border px-3 py-1.5 text-[12px]', days.includes(idx) ? 'border-[#7A808A] bg-[var(--surface-hover)] text-[var(--text)]' : 'border-[var(--border-subtle)] text-[var(--text-muted)]')}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => void create()} disabled={saving || !name.trim()}>{saving ? (editingHabitId ? 'Saving...' : 'Creating...') : (editingHabitId ? 'Save changes' : 'Create habit')}</Button>
        </div>
      </Dialog>
    </div>
  )
}
