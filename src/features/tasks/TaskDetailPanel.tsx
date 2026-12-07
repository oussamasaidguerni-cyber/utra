import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { X, Plus, Trash2, CheckCircle2, Circle, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input, TextArea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Badge } from '@/components/ui/Badge'
import { confirmDialog } from '@/components/ui/ConfirmDialog'
import { tasksRepository } from '@/core/repositories/tasks'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import type { Task, Project, Objective, TaskStatus, Priority, Category, CustomFieldDef, TaskRecurrence } from '@/types'
import { cn } from '@/lib/cn'

interface Props {
  task: Task | null
  projects: Project[]
  objectives: Objective[]
  categories: Category[]
  customFieldDefs: CustomFieldDef[]
  onClose: () => void
  onChanged: () => Promise<void> | void
}

const statuses: TaskStatus[] = ['todo', 'in_progress', 'done', 'archived']
const priorities: Priority[] = ['low', 'medium', 'high', 'urgent']

export function TaskDetailPanel({ task, projects, objectives, categories, customFieldDefs, onClose, onChanged }: Props) {
  const [draft, setDraft] = useState<Task | null>(task)
  const [subtaskTitle, setSubtaskTitle] = useState('')
  const { data: subtasks, refresh: refreshSubtasks } = useRepoQuery(
    () => (task ? tasksRepository.listSubtasks(task.id) : Promise.resolve([])),
    [task?.id],
    { enabled: !!task }
  )

  useEffect(() => { setDraft(task) }, [task])

  if (!task || !draft) return null
  const current = task

  async function save(patch: Partial<Task>) {
    const updated = await tasksRepository.update(current.id, patch)
    setDraft(updated)
    await onChanged()
  }

  async function addSubtask() {
    const title = subtaskTitle.trim()
    if (!title) return
    await tasksRepository.create({
      workspaceId: current.workspaceId,
      spaceId: current.spaceId,
      title,
      parentTaskId: current.id,
      projectId: current.projectId,
      objectiveId: current.objectiveId,
      status: 'todo',
      priority: 'medium',
    })
    setSubtaskTitle('')
    await refreshSubtasks()
    await onChanged()
  }

  async function toggleSubtask(id: string) {
    await tasksRepository.toggleDone(id)
    await refreshSubtasks()
    await onChanged()
  }

  async function deleteSubtask(id: string, title: string) {
    const ok = await confirmDialog({ title: 'Delete subtask', description: `Delete "${title}"?`, confirmLabel: 'Delete', tone: 'danger' })
    if (!ok) return
    await tasksRepository.remove(id)
    await refreshSubtasks()
    await onChanged()
  }

  async function deleteTask() {
    const ok = await confirmDialog({ title: 'Delete task', description: `Delete "${current.title}" and its subtasks?`, confirmLabel: 'Delete', tone: 'danger' })
    if (!ok) return
    await tasksRepository.remove(current.id)
    await onChanged()
    onClose()
  }

  const subtaskItems = subtasks ?? []
  const doneCount = subtaskItems.filter((s) => s.status === 'done').length

  return (
    <div className="fixed inset-0 z-50">
      <button className="absolute inset-0 bg-black/45" aria-label="Close task details" onClick={onClose} />
      <aside className="absolute inset-0 md:inset-y-0 md:left-auto md:right-0 md:w-full md:max-w-[680px] border-l-0 md:border-l border-[var(--border)] bg-[var(--bg-secondary)] shadow-[var(--shadow-lg)] overflow-y-auto">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[rgba(16,18,22,0.96)] px-4 md:px-5 py-4 backdrop-blur" style={{ paddingTop: 'max(env(safe-area-inset-top), 16px)' }}>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">Task details</p>
            <p className="mt-1 text-[12px] text-[var(--text-muted)] truncate">{task.id}</p>
          </div>
          <div className="flex items-center gap-2">
            <Link to={`/tasks/${task.id}`} className="inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1.5 text-[12px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"><ExternalLink size={13} /><span className="hidden sm:inline">Open page</span></Link>
            <Button variant="danger" size="sm" onClick={() => void deleteTask()}><Trash2 size={14} /><span className="hidden sm:inline">Delete</span></Button>
            <button onClick={onClose} className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]" aria-label="Close"><X size={18} /></button>
          </div>
        </div>

        <div className="space-y-6 px-4 md:px-5 py-5 pb-[calc(24px+env(safe-area-inset-bottom))]">
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Title</label>
            <Input
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              onBlur={() => { if (draft.title.trim() && draft.title !== task.title) void save({ title: draft.title }) }}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Description</label>
            <TextArea
              value={draft.description ?? ''}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              onBlur={() => { if ((draft.description ?? '') !== (task.description ?? '')) void save({ description: draft.description }) }}
              className="min-h-[120px]"
              placeholder="Add details..."
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Status</label>
              <Select value={draft.status} onChange={(e) => void save({ status: e.target.value as TaskStatus })}>
                {statuses.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Priority</label>
              <Select value={draft.priority} onChange={(e) => void save({ priority: e.target.value as Priority })}>
                {priorities.map((p) => <option key={p} value={p}>{p}</option>)}
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Start date</label>
              <Input type="date" value={draft.startDate ?? ''} onChange={(e) => void save({ startDate: e.target.value })} />
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Due date</label>
              <Input type="date" value={draft.dueDate ?? ''} onChange={(e) => void save({ dueDate: e.target.value })} />
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Project</label>
              <Select value={draft.projectId ?? ''} onChange={(e) => void save({ projectId: e.target.value || undefined })}>
                <option value="">No project</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
              {draft.projectId ? <Link to={`/projects/${draft.projectId}`} className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"><ExternalLink size={11} />Open project</Link> : null}
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Objective</label>
              <Select value={draft.objectiveId ?? ''} onChange={(e) => void save({ objectiveId: e.target.value || undefined })}>
                <option value="">No objective</option>
                {objectives.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
              </Select>
              {draft.objectiveId ? <Link to={`/objectives/${draft.objectiveId}`} className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"><ExternalLink size={11} />Open objective</Link> : null}
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Category</label>
              <Select value={draft.categoryId ?? ''} onChange={(e) => void save({ categoryId: e.target.value || undefined })}>
                <option value="">No category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-5">
            <h3 className="text-[14px] font-medium text-[var(--text)]">Recurrence</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Schedule</label>
                <Select
                  value={draft.recurrence?.kind ?? ''}
                  onChange={(e) => {
                    const v = e.target.value as TaskRecurrence['kind'] | ''
                    void save({ recurrence: v ? { kind: v, interval: v === 'custom' ? (draft.recurrence?.interval ?? 2) : undefined } : undefined })
                  }}
                >
                  <option value="">Does not repeat</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="custom">Custom interval</option>
                </Select>
              </div>
              {draft.recurrence?.kind === 'custom' && (
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Every N days</label>
                  <Input type="number" min={1} value={draft.recurrence.interval ?? 2} onChange={(e) => void save({ recurrence: { kind: 'custom', interval: Math.max(1, Number(e.target.value) || 1) } })} />
                </div>
              )}
            </div>
            <p className="mt-2 text-[11px] text-[var(--text-muted)]">Completing a recurring task creates the next occurrence.</p>
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Tags (comma separated)</label>
            <Input
              value={(draft.tags ?? []).join(', ')}
              onChange={(e) => setDraft({ ...draft, tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) })}
              onBlur={() => void save({ tags: draft.tags ?? [] })}
              placeholder="study, admin, urgent"
            />
            {(draft.tags ?? []).length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {draft.tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}
              </div>
            )}
          </div>

          {customFieldDefs.length > 0 && (
            <div className="border-t border-[var(--border-subtle)] pt-5">
              <h3 className="text-[14px] font-medium text-[var(--text)]">Custom fields</h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {customFieldDefs.map((def) => {
                  const val = draft.customFields?.[def.id]
                  const setVal = (next: string | number | boolean | null) => {
                    const customFields = { ...(draft.customFields ?? {}), [def.id]: next }
                    setDraft({ ...draft, customFields })
                    void save({ customFields })
                  }
                  return (
                    <div key={def.id}>
                      <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">{def.name}</label>
                      {def.type === 'text' && <Input value={String(val ?? '')} onChange={(e) => setVal(e.target.value)} />}
                      {def.type === 'number' && <Input type="number" value={val === null || val === undefined || val === '' ? '' : String(val)} onChange={(e) => setVal(e.target.value === '' ? null : Number(e.target.value))} />}
                      {def.type === 'date' && <Input type="date" value={String(val ?? '')} onChange={(e) => setVal(e.target.value || null)} />}
                      {def.type === 'boolean' && (
                        <label className="inline-flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
                          <input type="checkbox" checked={Boolean(val)} onChange={(e) => setVal(e.target.checked)} className="accent-[#D6D9DE]" /> Yes
                        </label>
                      )}
                      {def.type === 'select' && (
                        <Select value={String(val ?? '')} onChange={(e) => setVal(e.target.value || null)}>
                          <option value="">—</option>
                          {(def.options ?? []).map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                        </Select>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div className="border-t border-[var(--border-subtle)] pt-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-medium text-[var(--text)]">Subtasks</h3>
                <p className="mt-1 text-[12px] text-[var(--text-muted)]">{doneCount}/{subtaskItems.length} completed</p>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <Input value={subtaskTitle} onChange={(e) => setSubtaskTitle(e.target.value)} placeholder="Add a subtask..." onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addSubtask() } }} />
              <Button variant="secondary" onClick={() => void addSubtask()} disabled={!subtaskTitle.trim()}><Plus size={14} /></Button>
            </div>
            <div className="mt-4 space-y-2">
              {subtaskItems.length === 0 ? (
                <p className="text-[12px] text-[var(--text-muted)]">No subtasks.</p>
              ) : subtaskItems.map((s) => (
                <div key={s.id} className="flex items-center gap-3 rounded-[6px] border border-[var(--border-subtle)] bg-[rgba(255,255,255,0.01)] px-3 py-2">
                  <button onClick={() => void toggleSubtask(s.id)} className="text-[var(--text-muted)] hover:text-[var(--text)]" aria-label="Toggle subtask">
                    {s.status === 'done' ? <CheckCircle2 size={16} className="text-[var(--success)]" /> : <Circle size={16} />}
                  </button>
                  <span className={cn('flex-1 text-[13px]', s.status === 'done' ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text)]')}>{s.title}</span>
                  <button onClick={() => void deleteSubtask(s.id, s.title)} className="text-[var(--text-muted)] hover:text-[#E7A0A0]" aria-label="Delete subtask"><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </div>
  )
}
