import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Plus, Trash2, CheckCircle2, Circle } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, TextArea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Badge } from '@/components/ui/Badge'
import { confirmDialog } from '@/components/ui/ConfirmDialog'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { db } from '@/core/database/db'
import { milestonesRepository } from '@/core/repositories/milestones'
import { tasksRepository } from '@/core/repositories/tasks'
import { projectsRepository } from '@/core/repositories/projects'
import { habitsRepository } from '@/core/repositories/habits'
import { objectivesRepository } from '@/core/repositories/objectives'
import type { HabitEntry, ObjectiveProgressSource, ObjectiveStatus } from '@/types'
import { nowISO, formatDateMedium, todayISO } from '@/lib/date'
import { calculateObjectiveProgress, defaultObjectiveSource } from '@/core/analytics/objectives'
import { cn } from '@/lib/cn'

const SOURCE_LABELS: Record<ObjectiveProgressSource, string> = {
  manual: 'Manual progress',
  milestones: 'Milestones',
  tasks: 'Linked tasks',
  projects: 'Linked projects',
  habits: 'Habit consistency',
}

export function ObjectiveDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: objective, refresh: refreshObjective } = useRepoQuery(
    () => (id ? objectivesRepository.get(id) : Promise.resolve(undefined)),
    [id],
  )
  const { data: milestones, refresh: refreshMilestones } = useRepoQuery(
    () => (id ? milestonesRepository.listByObjective(id) : Promise.resolve([])),
    [id],
  )
  const spaceId = objective?.spaceId
  const { data: tasks, refresh: refreshTasks } = useRepoQuery(
    () => (spaceId ? db.tasks.where('spaceId').equals(spaceId).toArray() : Promise.resolve([])),
    [spaceId, id],
  )
  const { data: projects, refresh: refreshProjects } = useRepoQuery(
    () => (spaceId ? projectsRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId, id],
  )
  const { data: habits, refresh: refreshHabits } = useRepoQuery(
    () => (spaceId ? habitsRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId, id],
  )

  const linkedHabits = useMemo(() => (habits ?? []).filter((h) => h.objectiveId === id), [habits, id])
  const habitIds = useMemo(() => linkedHabits.map((h) => h.id), [linkedHabits])
  const { data: entriesByHabit } = useRepoQuery(async () => {
    const map: Record<string, HabitEntry[]> = {}
    for (const habitId of habitIds) map[habitId] = await habitsRepository.listEntries(habitId)
    return map
  }, [habitIds.join(',')])

  const [msTitle, setMsTitle] = useState('')
  const [msDueDate, setMsDueDate] = useState('')
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [name, setName] = useState<string | null>(null)
  const [description, setDescription] = useState<string | null>(null)

  const linkedTasks = useMemo(() => (tasks ?? []).filter((t) => t.objectiveId === id && !t.parentTaskId), [tasks, id])
  const linkedProjects = useMemo(() => (projects ?? []).filter((p) => p.objectiveId === id), [projects, id])
  const availableTasks = useMemo(() => (tasks ?? []).filter((t) => !t.parentTaskId && t.objectiveId !== id), [tasks, id])
  const availableProjects = useMemo(() => (projects ?? []).filter((p) => p.objectiveId !== id), [projects, id])
  const availableHabits = useMemo(() => (habits ?? []).filter((h) => h.objectiveId !== id), [habits, id])

  const progress = useMemo(() => {
    if (!objective) return null
    return calculateObjectiveProgress({
      objective,
      milestones: milestones ?? [],
      tasks: tasks ?? [],
      projects: projects ?? [],
      habits: habits ?? [],
      entriesByHabit: entriesByHabit ?? {},
      today: todayISO(),
    })
  }, [objective, milestones, tasks, projects, habits, entriesByHabit])

  if (!objective) return <div className="py-10 text-[14px] text-[var(--text-secondary)]">Objective not found. <Link to="/objectives" className="underline">Back to objectives</Link></div>
  const obj = objective
  const activeSource = defaultObjectiveSource(obj, milestones ?? [])
  const progressPct = progress?.pct ?? 0
  const progressLabel = progress?.label ?? 'No progress source selected.'
  const manualRetained = progress?.manualValue !== null && progress?.source !== 'manual'

  async function save(patch: Parameters<typeof objectivesRepository.update>[1]) {
    await objectivesRepository.update(obj.id, patch)
    await refreshObjective()
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }

  async function removeObjective() {
    const ok = await confirmDialog({ title: 'Delete objective', description: `Delete "${obj.title}"? Linked tasks, projects, and habits will remain but will be detached from this objective. Objective milestones will be deleted.`, confirmLabel: 'Delete objective', tone: 'danger' })
    if (!ok) return
    await objectivesRepository.remove(obj.id)
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
    navigate('/objectives')
  }

  async function addMilestone() {
    const t = msTitle.trim()
    if (!t) return
    await milestonesRepository.create({ objectiveId: obj.id, title: t, dueDate: msDueDate || undefined })
    setMsTitle(''); setMsDueDate('')
    await refreshMilestones()
  }

  async function linkTask(taskId: string) {
    if (!taskId) return
    await tasksRepository.update(taskId, { objectiveId: obj.id })
    await refreshTasks(); window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }
  async function createLinkedTask() {
    const title = newTaskTitle.trim()
    if (!title || !obj) return
    await tasksRepository.create({
      workspaceId: obj.workspaceId,
      spaceId: obj.spaceId,
      title,
      objectiveId: obj.id,
      priority: 'medium',
      status: 'todo',
    })
    setNewTaskTitle(''); await refreshTasks(); window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }
  async function unlinkTask(taskId: string) { await tasksRepository.update(taskId, { objectiveId: undefined }); await refreshTasks(); window.dispatchEvent(new CustomEvent('utra:data-changed')) }
  async function linkProject(projectId: string) { if (!projectId) return; await projectsRepository.update(projectId, { objectiveId: obj.id }); await refreshProjects() }
  async function unlinkProject(projectId: string) { await projectsRepository.update(projectId, { objectiveId: undefined }); await refreshProjects() }
  async function linkHabit(habitId: string) { if (!habitId) return; await habitsRepository.update(habitId, { objectiveId: obj.id }); await refreshHabits() }
  async function unlinkHabit(habitId: string) { await habitsRepository.update(habitId, { objectiveId: undefined }); await refreshHabits() }

  return (
    <div>
      <div className="mb-4"><Link to="/objectives" className="inline-flex items-center gap-2 text-[13px] text-[var(--text-muted)] hover:text-[var(--text)]"><ArrowLeft size={14} />Back to objectives</Link></div>
      <PageHeader eyebrow="Objective" title={obj.title} subtitle={obj.description || 'No description.'} actions={<Button variant="danger" size="sm" onClick={() => void removeObjective()}><Trash2 size={14} />Delete</Button>} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="space-y-6">
          <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
            <h2 className="text-[14px] font-medium text-[var(--text)]">Details</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Title</label><Input value={name ?? obj.title} onChange={(e) => setName(e.target.value)} onBlur={() => { const v = (name ?? obj.title).trim(); if (v && v !== obj.title) void save({ title: v }) }} /></div>
              <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Status</label><Select value={obj.status} onChange={(e) => void save({ status: e.target.value as ObjectiveStatus })}><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option><option value="archived">Archived</option></Select></div>
              <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Target date</label><Input type="date" value={obj.targetDate ?? ''} onChange={(e) => void save({ targetDate: e.target.value || undefined })} /></div>
              <div className="sm:col-span-2"><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Description</label><TextArea value={description ?? obj.description ?? ''} onChange={(e) => setDescription(e.target.value)} onBlur={() => { const v = (description ?? obj.description ?? '').trim(); if (v !== (obj.description ?? '')) void save({ description: v }) }} className="min-h-[100px]" /></div>
            </div>
          </section>

          <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
            <h2 className="text-[14px] font-medium text-[var(--text)]">Milestones</h2>
            <p className="mt-1 text-[12px] text-[var(--text-muted)]">Milestones can drive progress when selected as the progress source.</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_170px_auto]">
              <Input value={msTitle} onChange={(e) => setMsTitle(e.target.value)} placeholder="Add a milestone..." onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addMilestone() } }} />
              <Input type="date" value={msDueDate} onChange={(e) => setMsDueDate(e.target.value)} />
              <Button variant="secondary" onClick={() => void addMilestone()} disabled={!msTitle.trim()}><Plus size={14} />Add</Button>
            </div>
            <div className="mt-4 space-y-2">
              {(milestones ?? []).length === 0 ? <p className="text-[13px] text-[var(--text-muted)]">No milestones yet.</p> : (milestones ?? []).map((m) => (
                <div key={m.id} className="flex items-center gap-3 rounded-[6px] border border-[var(--border-subtle)] px-3 py-2">
                  <input type="checkbox" checked={m.done} onChange={async () => { await milestonesRepository.toggle(m.id); await refreshMilestones() }} className="accent-[#D6D9DE]" />
                  <input
                    defaultValue={m.title}
                    onBlur={async (e) => { const v = e.target.value.trim(); if (v && v !== m.title) { await milestonesRepository.update(m.id, { title: v }); await refreshMilestones() } }}
                    className={cn('min-w-0 flex-1 bg-transparent text-[13px] outline-none', m.done ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text)]')}
                  />
                  <input type="date" value={m.dueDate ?? ''} onChange={async (e) => { await milestonesRepository.update(m.id, { dueDate: e.target.value || undefined }); await refreshMilestones() }} className="bg-transparent text-[11px] text-[var(--text-muted)] outline-none" />
                  {m.completedAt ? <span className="hidden text-[11px] text-[var(--text-muted)] sm:inline">Done {formatDateMedium(m.completedAt.slice(0, 10))}</span> : null}
                  <button onClick={async () => { await milestonesRepository.remove(m.id); await refreshMilestones() }} className="text-[var(--text-muted)] hover:text-[#D89A9A]" aria-label="Delete milestone"><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
            <h2 className="text-[14px] font-medium text-[var(--text)]">Linked tasks</h2>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Input value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} placeholder="Create a task for this objective..." onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void createLinkedTask() } }} />
              <Button variant="secondary" onClick={() => void createLinkedTask()} disabled={!newTaskTitle.trim()}><Plus size={14} />Add</Button>
            </div>
            <div className="mt-2">
              <Select defaultValue="" onChange={(e) => { void linkTask(e.target.value); e.currentTarget.value = '' }}>
                <option value="">Link an existing task...</option>
                {availableTasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
              </Select>
            </div>
            <div className="mt-4 space-y-2">
              {linkedTasks.length === 0 ? <p className="text-[13px] text-[var(--text-muted)]">No linked tasks.</p> : linkedTasks.map((t) => (
                <div key={t.id} className="flex items-center gap-3 rounded-[6px] border border-[var(--border-subtle)] px-3 py-2">
                  {t.status === 'done' ? <CheckCircle2 size={15} className="text-[var(--success)]" /> : <Circle size={15} className="text-[var(--text-muted)]" />}
                  <Link to={`/tasks/${t.id}`} className={cn('min-w-0 flex-1 truncate text-[13px] hover:underline', t.status === 'done' ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text)]')}>{t.title}</Link>
                  <span className="text-[11px] text-[var(--text-muted)] capitalize">{t.status.replace('_', ' ')}</span>
                  <button onClick={() => void unlinkTask(t.id)} className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]">Unlink</button>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
            <h2 className="text-[14px] font-medium text-[var(--text)]">Progress</h2>
            <div className="mt-4">
              <p className="text-[32px] font-semibold tracking-[-0.02em] text-[var(--text)] tabular-nums">{progressPct}%</p>
              <p className="mt-1 text-[12px] text-[var(--text-muted)]">{progressLabel}</p>
              <div className="mt-4 h-2 rounded-full bg-[#23272D]"><div className="h-2 rounded-full bg-[#AEB4BD]" style={{ width: `${Math.max(0, Math.min(100, progressPct))}%` }} /></div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Badge tone={obj.status === 'active' ? 'success' : obj.status === 'completed' ? 'info' : 'muted'}>{obj.status}</Badge>
                {obj.targetDate ? <Badge>Target {formatDateMedium(obj.targetDate)}</Badge> : null}
              </div>
            </div>

            <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Progress source</label>
              <Select value={activeSource} onChange={(e) => void save({ progressSource: e.target.value as ObjectiveProgressSource })}>
                {(Object.keys(SOURCE_LABELS) as ObjectiveProgressSource[]).map((source) => <option key={source} value={source}>{SOURCE_LABELS[source]}</option>)}
              </Select>
              <p className="mt-2 text-[11px] text-[var(--text-muted)]">Progress is always derived from exactly one transparent source. Manual values are retained when another source is active.</p>

              {activeSource === 'manual' && (
                <div className="mt-4">
                  <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Manual progress (%)</label>
                  <Input type="number" min={0} max={100} value={String(obj.progressManual ?? 0)} onChange={(e) => void save({ progressManual: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })} className="w-32" />
                </div>
              )}
              {activeSource === 'habits' && (
                <div className="mt-4">
                  <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Consistency window (days)</label>
                  <Input type="number" min={1} max={365} value={String(obj.progressHabitWindow ?? 30)} onChange={(e) => void save({ progressHabitWindow: Math.max(1, Math.min(365, Number(e.target.value) || 30)) })} className="w-32" />
                </div>
              )}
              {manualRetained ? <p className="mt-3 text-[11px] text-[var(--warn)]">Manual value {progress?.manualValue}% is retained but not used while “{SOURCE_LABELS[activeSource]}” is selected.</p> : null}

              {progress && progress.contributions.length > 0 ? (
                <div className="mt-4 space-y-2">
                  <p className="text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">What contributes</p>
                  {progress.contributions.slice(0, 30).map((c) => (
                    <div key={c.id} className="rounded-[6px] border border-[var(--border-subtle)] px-3 py-2">
                      <div className="flex items-center justify-between gap-3">
                        {c.href ? <Link to={c.href} className="min-w-0 truncate text-[12px] text-[var(--text)] hover:underline">{c.label}</Link> : <span className="min-w-0 truncate text-[12px] text-[var(--text)]">{c.label}</span>}
                        <span className="shrink-0 text-[11px] tabular-nums text-[var(--text-muted)]">{c.pct}%</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{c.detail}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-[12px] text-[var(--text-muted)]">Nothing contributes to this source yet. Add {activeSource === 'milestones' ? 'milestones' : activeSource === 'tasks' ? 'linked tasks' : activeSource === 'projects' ? 'linked projects' : activeSource === 'habits' ? 'linked habits' : 'a manual value'} to see progress.</p>
              )}
            </div>
          </section>

          <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
            <h2 className="text-[14px] font-medium text-[var(--text)]">Linked projects</h2>
            <div className="mt-4"><Select defaultValue="" onChange={(e) => { void linkProject(e.target.value); e.currentTarget.value = '' }}><option value="">Link a project...</option>{availableProjects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></div>
            <div className="mt-4 space-y-2">
              {linkedProjects.length === 0 ? <p className="text-[13px] text-[var(--text-muted)]">No linked projects.</p> : linkedProjects.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 rounded-[6px] border border-[var(--border-subtle)] px-3 py-2">
                  <Link to={`/projects/${p.id}`} className="text-[13px] text-[var(--text)] hover:underline">{p.name}</Link>
                  <button onClick={() => void unlinkProject(p.id)} className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]">Unlink</button>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
            <h2 className="text-[14px] font-medium text-[var(--text)]">Linked habits</h2>
            <div className="mt-4"><Select defaultValue="" onChange={(e) => { void linkHabit(e.target.value); e.currentTarget.value = '' }}><option value="">Link a habit...</option>{availableHabits.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</Select></div>
            <div className="mt-4 space-y-2">
              {linkedHabits.length === 0 ? <p className="text-[13px] text-[var(--text-muted)]">No linked habits.</p> : linkedHabits.map((h) => (
                <div key={h.id} className="flex items-center justify-between gap-3 rounded-[6px] border border-[var(--border-subtle)] px-3 py-2">
                  <Link to={`/habits?habit=${h.id}`} className="text-[13px] text-[var(--text)] hover:underline">{h.name}</Link>
                  <button onClick={() => void unlinkHabit(h.id)} className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]">Unlink</button>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
            <h2 className="text-[14px] font-medium text-[var(--text)]">Progress history</h2>
            <p className="mt-1 text-[12px] text-[var(--text-muted)]">Derived from milestone completion records.</p>
            <div className="mt-4 space-y-3">
              {(milestones ?? []).filter((m) => m.completedAt).length === 0 ? (
                <p className="text-[13px] text-[var(--text-muted)]">No completed milestones yet.</p>
              ) : (milestones ?? []).filter((m) => m.completedAt).sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '')).map((m) => (
                <div key={m.id} className="flex items-start gap-3">
                  <div className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#A9D2B2]" />
                  <div>
                    <p className="text-[13px] text-[var(--text-secondary)]">Completed: {m.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{formatDateMedium((m.completedAt ?? '').slice(0, 10))}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
