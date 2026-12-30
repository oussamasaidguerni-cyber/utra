import { useMemo, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { ArrowLeft, Plus, Trash2, CheckCircle2, Circle, Link2, Unlink } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, TextArea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Badge } from '@/components/ui/Badge'
import { confirmDialog } from '@/components/ui/ConfirmDialog'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { projectsRepository } from '@/core/repositories/projects'
import { tasksRepository } from '@/core/repositories/tasks'
import { milestonesRepository } from '@/core/repositories/milestones'
import { journalRepository } from '@/core/repositories/journal'
import { notesRepository } from '@/core/repositories/knowledge'
import { db } from '@/core/database/db'
import type { Priority, ProjectStatus, Task } from '@/types'
import { formatDateMedium } from '@/lib/date'
import { calculateProjectProgress } from '@/core/analytics/objectives'
import { cn } from '@/lib/cn'

const priorities: Priority[] = ['low', 'medium', 'high', 'urgent']

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: project, refresh: refreshProject } = useRepoQuery(() => (id ? projectsRepository.get(id) : Promise.resolve(undefined)), [id])
  const spaceId = project?.spaceId
  const { data: allTasks, refresh: refreshTasks } = useRepoQuery(
    () => (spaceId ? db.tasks.where('spaceId').equals(spaceId).toArray() : Promise.resolve([] as Task[])),
    [spaceId],
  )
  const { data: milestones, refresh: refreshMilestones } = useRepoQuery(() => (id ? milestonesRepository.listByProject(id) : Promise.resolve([])), [id])
  const { data: activity } = useRepoQuery(async () => {
    if (!id) return []
    const all = await db.activityEvents.where('entityId').equals(id).toArray()
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 20)
  }, [id])
  const { data: journal } = useRepoQuery(() => (spaceId ? journalRepository.listBySpace(spaceId) : Promise.resolve([])), [spaceId])
  const { data: notes } = useRepoQuery(() => (spaceId ? notesRepository.listBySpace(spaceId) : Promise.resolve([])), [spaceId])

  const [msTitle, setMsTitle] = useState('')
  const [msDueDate, setMsDueDate] = useState('')
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [newTaskPriority, setNewTaskPriority] = useState<Priority>('medium')
  const [newTaskDue, setNewTaskDue] = useState('')
  const [name, setName] = useState<string | null>(null)
  const [description, setDescription] = useState<string | null>(null)

  const projectTasks = useMemo(() => (allTasks ?? []).filter((t) => t.projectId === id && !t.parentTaskId), [allTasks, id])
  const availableTasks = useMemo(() => (allTasks ?? []).filter((t) => !t.parentTaskId && t.projectId !== id), [allTasks, id])
  const progress = useMemo(() => (project ? calculateProjectProgress(project, allTasks ?? []) : null), [project, allTasks])
  const displayPct = progress?.pct ?? 0
  const relatedJournal = useMemo(() => (journal ?? []).filter((e) => e.projectId === id).slice(0, 6), [journal, id])
  const relatedNotes = useMemo(() => (notes ?? []).filter((n) => n.projectId === id).slice(0, 6), [notes, id])

  if (!project) {
    return <div className="py-10 text-[14px] text-[var(--text-secondary)]">Project not found. <Link to="/projects" className="underline">Back to projects</Link></div>
  }
  const proj = project

  async function savePatch(patch: { name?: string; description?: string; status?: ProjectStatus; targetDate?: string; startDate?: string; progressManual?: number }) {
    await projectsRepository.update(proj.id, patch)
    await refreshProject()
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }

  async function createTask() {
    const title = newTaskTitle.trim()
    if (!title) return
    await tasksRepository.create({
      workspaceId: proj.workspaceId,
      spaceId: proj.spaceId,
      title,
      priority: newTaskPriority,
      dueDate: newTaskDue || undefined,
      projectId: proj.id,
      objectiveId: proj.objectiveId,
    })
    setNewTaskTitle(''); setNewTaskDue(''); setNewTaskPriority('medium')
    await refreshTasks()
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }

  async function linkTask(taskId: string) {
    if (!taskId) return
    await tasksRepository.update(taskId, { projectId: proj.id })
    await refreshTasks()
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }

  async function unlinkTask(taskId: string) {
    await tasksRepository.update(taskId, { projectId: undefined })
    await refreshTasks()
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }

  async function addMilestone() {
    const t = msTitle.trim()
    if (!t) return
    await milestonesRepository.create({ projectId: proj.id, title: t, dueDate: msDueDate || undefined })
    setMsTitle(''); setMsDueDate('')
    await refreshMilestones()
  }

  async function removeProject() {
    const ok = await confirmDialog({ title: 'Delete project', description: `Delete "${proj.name}"? Tasks will remain but will be detached from this project. Project milestones will be deleted.`, confirmLabel: 'Delete project', tone: 'danger' })
    if (!ok) return
    await projectsRepository.remove(proj.id)
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
    navigate('/projects')
  }

  return (
    <div>
      <div className="mb-4">
        <Link to="/projects" className="inline-flex items-center gap-2 text-[13px] text-[var(--text-muted)] hover:text-[var(--text)]"><ArrowLeft size={14} />Back to projects</Link>
      </div>
      <PageHeader
        eyebrow="Project"
        title={proj.name}
        subtitle={proj.description || 'No description.'}
        actions={<Button variant="danger" size="sm" onClick={() => void removeProject()}><Trash2 size={14} />Delete</Button>}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="space-y-6">
          <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
            <h2 className="text-[14px] font-medium text-[var(--text)]">Details</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Name</label>
                <Input value={name ?? proj.name} onChange={(e) => setName(e.target.value)} onBlur={() => { const v = (name ?? proj.name).trim(); if (v && v !== proj.name) void savePatch({ name: v }) }} />
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Status</label>
                <Select value={proj.status} onChange={(e) => void savePatch({ status: e.target.value as ProjectStatus })}>
                  <option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option><option value="archived">Archived</option>
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Start date</label>
                <Input type="date" value={proj.startDate ?? ''} onChange={(e) => void savePatch({ startDate: e.target.value || undefined })} />
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Target date</label>
                <Input type="date" value={proj.targetDate ?? ''} onChange={(e) => void savePatch({ targetDate: e.target.value || undefined })} />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Description</label>
                <TextArea value={description ?? proj.description ?? ''} onChange={(e) => setDescription(e.target.value)} onBlur={() => { const v = (description ?? proj.description ?? '').trim(); if (v !== (proj.description ?? '')) void savePatch({ description: v }) }} className="min-h-[100px]" />
              </div>
            </div>
          </section>

          <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[14px] font-medium text-[var(--text)]">Linked tasks</h2>
                <p className="mt-1 text-[12px] text-[var(--text-muted)]">{progress?.derived === 'tasks' ? `${progress.done}/${progress.total} completed` : 'No linked tasks yet'}</p>
              </div>
              <Link to="/tasks" className="text-[12px] text-[var(--text-secondary)] hover:text-[var(--text)]">Open tasks</Link>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px_150px_auto]">
              <Input value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} placeholder="Create a task in this project..." onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void createTask() } }} />
              <Select value={newTaskPriority} onChange={(e) => setNewTaskPriority(e.target.value as Priority)}>{priorities.map((p) => <option key={p} value={p}>{p}</option>)}</Select>
              <Input type="date" value={newTaskDue} onChange={(e) => setNewTaskDue(e.target.value)} />
              <Button variant="secondary" onClick={() => void createTask()} disabled={!newTaskTitle.trim()}><Plus size={14} />Add</Button>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <Link2 size={14} className="text-[var(--text-muted)]" />
              <Select defaultValue="" onChange={(e) => { void linkTask(e.target.value); e.currentTarget.value = '' }} className="h-8">
                <option value="">Link an existing task...</option>
                {availableTasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
              </Select>
            </div>

            <div className="mt-4 space-y-2">
              {projectTasks.length === 0 ? <p className="text-[13px] text-[var(--text-muted)]">No tasks linked to this project yet. Create one above or link an existing task.</p> : projectTasks.map((t) => (
                <div key={t.id} className="flex items-center gap-3 rounded-[6px] border border-[var(--border-subtle)] px-3 py-2">
                  {t.status === 'done' ? <CheckCircle2 size={15} className="text-[var(--success)]" /> : <Circle size={15} className="text-[var(--text-muted)]" />}
                  <Link to={`/tasks/${t.id}`} className={cn('min-w-0 flex-1 truncate text-[13px] hover:underline', t.status === 'done' ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text)]')}>{t.title}</Link>
                  {t.dueDate ? <span className="text-[11px] text-[var(--text-muted)]">{formatDateMedium(t.dueDate)}</span> : null}
                  <span className="text-[11px] text-[var(--text-muted)] capitalize">{t.status.replace('_', ' ')}</span>
                  <button onClick={() => void unlinkTask(t.id)} className="text-[var(--text-muted)] hover:text-[var(--text)]" title="Unlink task"><Unlink size={13} /></button>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
            <h2 className="text-[14px] font-medium text-[var(--text)]">Milestones</h2>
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
                  <button onClick={async () => { await milestonesRepository.remove(m.id); await refreshMilestones() }} className="text-[var(--text-muted)] hover:text-[#D89A9A]" aria-label="Delete milestone"><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
            <h2 className="text-[14px] font-medium text-[var(--text)]">Progress</h2>
            <div className="mt-4">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-[32px] font-semibold tracking-[-0.02em] text-[var(--text)] tabular-nums">{displayPct}%</p>
                  <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                    {progress?.derived === 'tasks'
                      ? `Calculated from linked tasks (${progress.done}/${progress.total}).`
                      : progress?.derived === 'manual'
                        ? 'Manual progress (no linked tasks).'
                        : 'No linked tasks and no manual progress set.'}
                  </p>
                </div>
                <Badge tone={proj.status === 'active' ? 'success' : proj.status === 'completed' ? 'info' : 'muted'}>{proj.status}</Badge>
              </div>
              <div className="mt-4 h-2 rounded-full bg-[#23272D]"><div className="h-2 rounded-full bg-[#AEB4BD]" style={{ width: `${Math.max(0, Math.min(100, displayPct))}%` }} /></div>
              {projectTasks.length > 0 ? (
                <div className="mt-4 space-y-1.5">
                  {projectTasks.map((t) => (
                    <div key={t.id} className="flex items-center justify-between gap-3 text-[11px]">
                      <span className={cn('truncate', t.status === 'done' ? 'text-[var(--text-muted)]' : 'text-[var(--text-secondary)]')}>{t.title}</span>
                      <span className="shrink-0 text-[var(--text-muted)]">{t.status === 'done' ? 'Done' : 'Open'}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
            {progress?.derived !== 'tasks' && (
              <div className="mt-5">
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Manual progress (%)</label>
                <Input type="number" min={0} max={100} value={String(proj.progressManual ?? 0)} onChange={(e) => void savePatch({ progressManual: Math.max(0, Math.min(100, Number(e.target.value))) })} className="w-32" />
                <p className="mt-2 text-[11px] text-[var(--text-muted)]">Manual progress is used only when there are no linked tasks.</p>
              </div>
            )}
          </section>

          <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
            <h2 className="text-[14px] font-medium text-[var(--text)]">Related records</h2>
            <div className="mt-4 space-y-4">
              <div>
                <p className="mb-2 text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">Journal</p>
                {relatedJournal.length === 0 ? <p className="text-[13px] text-[var(--text-muted)]">No linked journal entries.</p> : (
                  <div className="space-y-2">
                    {relatedJournal.map((e) => <Link key={e.id} to={`/journal/${e.id}`} className="block rounded-[6px] border border-[var(--border-subtle)] px-3 py-2 text-[13px] text-[var(--text)] hover:bg-[var(--surface)]">{e.title || e.date}</Link>)}
                  </div>
                )}
              </div>
              <div>
                <p className="mb-2 text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">Notes</p>
                {relatedNotes.length === 0 ? <p className="text-[13px] text-[var(--text-muted)]">No linked notes.</p> : (
                  <div className="space-y-2">
                    {relatedNotes.map((n) => <Link key={n.id} to={`/knowledge/${n.id}`} className="block rounded-[6px] border border-[var(--border-subtle)] px-3 py-2 text-[13px] text-[var(--text)] hover:bg-[var(--surface)]">{n.title}</Link>)}
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
            <h2 className="text-[14px] font-medium text-[var(--text)]">Activity</h2>
            <div className="mt-4 space-y-3">
              {(activity ?? []).length === 0 ? <p className="text-[13px] text-[var(--text-muted)]">No project activity recorded yet.</p> : (activity ?? []).map((e) => (
                <div key={e.id} className="flex items-start gap-3">
                  <div className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#7A808A]" />
                  <div>
                    <p className="text-[13px] text-[var(--text-secondary)] capitalize">{e.type.replace(/[._]/g, ' ')}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{formatDateMedium(e.createdAt.slice(0, 10))}</p>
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
