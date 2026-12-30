import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, CheckCircle2, Circle, Trash2, Calendar, LayoutList, KanbanSquare, ChevronLeft, ChevronRight, SlidersHorizontal, Tag, FolderPlus, ChevronUp, ChevronDown, Pencil } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, TextArea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Dialog } from '@/components/ui/Dialog'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { confirmDialog } from '@/components/ui/ConfirmDialog'
import { toast } from '@/stores/toast-store'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { tasksRepository } from '@/core/repositories/tasks'
import { projectsRepository } from '@/core/repositories/projects'
import { categoriesRepository } from '@/core/repositories/categories'
import { customFieldsRepository } from '@/core/repositories/custom-fields'
import { db } from '@/core/database/db'
import type { Priority, Task, TaskStatus, Objective, CustomFieldType } from '@/types'
import { cn } from '@/lib/cn'
import { formatDateMedium, todayISO, toISODate } from '@/lib/date'
import { TaskDetailPanel } from './TaskDetailPanel'
import { PRIORITY_ORDER, STATUS_LABELS, isOverdue } from './task-utils'

type ViewMode = 'list' | 'board' | 'calendar'
const priorities: Priority[] = ['low', 'medium', 'high', 'urgent']

async function listObjectives(spaceId: string): Promise<Objective[]> {
  return db.objectives.where('spaceId').equals(spaceId).toArray()
}

function monthDays(year: number, month: number) {
  const first = new Date(year, month, 1)
  const start = new Date(first)
  start.setDate(first.getDate() - ((first.getDay() + 6) % 7)) // monday start
  const cells: Date[] = []
  for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); cells.push(d) }
  return cells
}

export function TasksPage() {
  const workspace = useAppStore((s) => s.workspace)
  const settings = useAppStore((s) => s.settings)
  const spaceId = settings?.activeSpaceId
  const { data: tasks, refresh } = useRepoQuery(() => (spaceId ? tasksRepository.listBySpace(spaceId) : Promise.resolve([])), [spaceId])
  const { data: projects } = useRepoQuery(() => (spaceId ? projectsRepository.listBySpace(spaceId) : Promise.resolve([])), [spaceId])
  const { data: objectives } = useRepoQuery(() => (spaceId ? listObjectives(spaceId) : Promise.resolve([])), [spaceId])
  const { data: categories, refresh: refreshCategories } = useRepoQuery(() => (spaceId ? categoriesRepository.listBySpace(spaceId, 'task') : Promise.resolve([])), [spaceId])
  const { data: customFieldDefs, refresh: refreshFieldDefs } = useRepoQuery(() => (workspace ? customFieldsRepository.list(workspace.id, 'task') : Promise.resolve([])), [workspace?.id])

  const [view, setView] = useState<ViewMode>('list')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all'>('all')
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'all'>('all')
  const [projectFilter, setProjectFilter] = useState<string>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<'due' | 'priority' | 'created'>('due')
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<Priority>('medium')
  const [dueDate, setDueDate] = useState('')
  const [startDate, setStartDate] = useState('')
  const [projectId, setProjectId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [saving, setSaving] = useState(false)
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [monthCursor, setMonthCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [manageOpen, setManageOpen] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')
  const [newFieldName, setNewFieldName] = useState('')
  const [newFieldType, setNewFieldType] = useState<CustomFieldType>('text')
  const [newFieldOptions, setNewFieldOptions] = useState('')
  const [bulkStatus, setBulkStatus] = useState<TaskStatus>('todo')
  const [bulkPriority, setBulkPriority] = useState<Priority>('medium')
  const [bulkCategory, setBulkCategory] = useState('')
  const [bulkTag, setBulkTag] = useState('')
  const [dragTaskId, setDragTaskId] = useState<string | null>(null)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; task: Task } | null>(null)

  useEffect(() => {
    if (!contextMenu) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setContextMenu(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [contextMenu])
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null)
  const [editFieldName, setEditFieldName] = useState('')
  const [editFieldType, setEditFieldType] = useState<CustomFieldType>('text')
  const [editFieldOptions, setEditFieldOptions] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()

  useEffect(() => {
    if (searchParams.get('new') !== '1') return
    setOpen(true)
    setSearchParams({}, { replace: true })
  }, [searchParams, setSearchParams])

  const rootTasks = useMemo(() => (tasks ?? []).filter((t) => !t.parentTaskId), [tasks])
  const selectedTask = useMemo(() => (tasks ?? []).find((t) => t.id === selectedTaskId) ?? null, [tasks, selectedTaskId])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    let list = rootTasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false
      if (projectFilter !== 'all' && (t.projectId ?? '') !== projectFilter) return false
      if (categoryFilter !== 'all' && (t.categoryId ?? '') !== categoryFilter) return false
      if (q && !`${t.title} ${t.description ?? ''} ${(t.tags ?? []).join(' ')}`.toLowerCase().includes(q)) return false
      return true
    })
    list.sort((a, b) => {
      if (sortBy === 'priority') return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999')
      if (sortBy === 'created') return b.createdAt.localeCompare(a.createdAt)
      return (a.dueDate ?? '9999-99-99').localeCompare(b.dueDate ?? '9999-99-99') || PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
    })
    return list
  }, [rootTasks, query, statusFilter, priorityFilter, projectFilter, categoryFilter, sortBy])

  async function refreshAll() { await refresh(); window.dispatchEvent(new CustomEvent('utra:data-changed')) }

  async function createTask() {
    if (!workspace || !spaceId || !title.trim()) return
    setSaving(true)
    try {
      await tasksRepository.create({ workspaceId: workspace.id, spaceId, title, description, priority, dueDate: dueDate || undefined, startDate: startDate || undefined, projectId: projectId || undefined, categoryId: categoryId || undefined })
      setTitle(''); setDescription(''); setPriority('medium'); setDueDate(''); setStartDate(''); setProjectId(''); setCategoryId(''); setOpen(false)
      await refreshAll()
    } finally { setSaving(false) }
  }

  async function toggle(task: Task) {
    const wasDone = task.status === 'done'
    await tasksRepository.toggleDone(task.id); await refreshAll()
    toast(wasDone ? 'Task marked as active' : 'Task completed', {
      actionLabel: 'Undo',
      onAction: async () => { await tasksRepository.toggleDone(task.id); await refreshAll() },
    })
  }
  async function remove(task: Task) {
    const ok = await confirmDialog({ title: 'Delete task', description: `Delete "${task.title}" and its subtasks?`, confirmLabel: 'Delete', tone: 'danger' })
    if (!ok) return
    await tasksRepository.remove(task.id); await refreshAll()
    toast('Task deleted', { tone: 'danger' })
  }
  async function setStatus(task: Task, status: TaskStatus) {
    const prev = task.status
    await tasksRepository.update(task.id, { status }); await refreshAll()
    toast(`Task moved to ${STATUS_LABELS[status].toLowerCase()}`, {
      actionLabel: 'Undo',
      onAction: async () => { await tasksRepository.update(task.id, { status: prev }); await refreshAll() },
    })
  }

  function toggleSelect(id: string) { setSelectedIds((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n }) }
  function allVisibleSelected() { return filtered.length > 0 && filtered.every((t) => selectedIds.has(t.id)) }
  function toggleSelectAll() { setSelectedIds(allVisibleSelected() ? new Set() : new Set(filtered.map((t) => t.id))) }

  async function bulkApply(patch: Partial<Pick<Task, 'status' | 'priority' | 'categoryId'>>) {
    if (selectedIds.size === 0) return
    await tasksRepository.bulkUpdate(Array.from(selectedIds), patch)
    setSelectedIds(new Set()); await refreshAll()
  }
  async function bulkAddTag() {
    const tag = bulkTag.trim()
    if (!tag || selectedIds.size === 0) return
    const selected = (tasks ?? []).filter((t) => selectedIds.has(t.id))
    await Promise.all(selected.map((t) => tasksRepository.update(t.id, { tags: Array.from(new Set([...(t.tags ?? []), tag])) })))
    setBulkTag(''); setSelectedIds(new Set()); await refreshAll()
  }
  async function bulkDelete() {
    const ok = await confirmDialog({ title: 'Delete selected tasks', description: `Delete ${selectedIds.size} selected task(s)? Subtasks will also be deleted.`, confirmLabel: 'Delete', tone: 'danger' })
    if (!ok) return
    await tasksRepository.bulkRemove(Array.from(selectedIds)); setSelectedIds(new Set()); await refreshAll()
  }

  async function addCategory() {
    if (!workspace || !spaceId || !newCategoryName.trim()) return
    await categoriesRepository.create({ workspaceId: workspace.id, spaceId, kind: 'task', name: newCategoryName })
    setNewCategoryName(''); await refreshCategories()
  }
  async function renameCategory(id: string, name: string) {
    const trimmed = name.trim()
    if (!trimmed) return
    await categoriesRepository.update(id, { name: trimmed }); await refreshCategories(); await refreshAll()
  }
  async function deleteCategory(id: string, name: string) {
    const ok = await confirmDialog({ title: 'Delete category', description: `Delete "${name}"? Tasks in this category will keep their data but lose this category assignment.`, confirmLabel: 'Delete', tone: 'danger' })
    if (!ok) return
    await categoriesRepository.remove(id); await refreshCategories(); await refreshAll()
  }
  async function addField() {
    if (!workspace || !newFieldName.trim()) return
    const options = newFieldType === 'select' ? newFieldOptions.split(',').map((s) => s.trim()).filter(Boolean) : undefined
    await customFieldsRepository.create({ workspaceId: workspace.id, entity: 'task', name: newFieldName, type: newFieldType, options })
    setNewFieldName(''); setNewFieldOptions(''); setNewFieldType('text'); await refreshFieldDefs()
  }
  async function removeField(id: string, name: string) {
    const ok = await confirmDialog({ title: 'Delete custom field', description: `Delete field "${name}"? Existing values on tasks will remain stored but will no longer be editable in the UI.`, confirmLabel: 'Delete', tone: 'danger' })
    if (!ok) return
    await customFieldsRepository.remove(id); await refreshFieldDefs()
  }
  async function saveField(f: { id: string }) {
    if (!workspace || !editFieldName.trim()) return
    const options = editFieldType === 'select' ? editFieldOptions.split(',').map((s) => s.trim()).filter(Boolean) : undefined
    await customFieldsRepository.update(f.id, { name: editFieldName, type: editFieldType, options })
    setEditingFieldId(null); await refreshFieldDefs(); await refreshAll()
  }
  async function reorderField(id: string, dir: -1 | 1) {
    if (!workspace) return
    await customFieldsRepository.reorder(workspace.id, 'task', id, dir)
    await refreshFieldDefs()
  }

  const projectName = (id?: string) => (projects ?? []).find((p) => p.id === id)?.name
  const categoryName = (id?: string) => (categories ?? []).find((c) => c.id === id)?.name

  const activeFilterCount = [statusFilter !== 'all', priorityFilter !== 'all', projectFilter !== 'all', categoryFilter !== 'all', sortBy !== 'due'].filter(Boolean).length

  return (
    <div>
      <PageHeader
        eyebrow="Workspace"
        title="Tasks"
        subtitle="Capture, prioritize, and complete work with clarity."
        actions={
          <div className="flex w-full sm:w-auto gap-2">
            <Button variant="secondary" onClick={() => setManageOpen(true)} className="flex-1 sm:flex-none"><SlidersHorizontal size={15} /><span className="sm:inline">Manage</span></Button>
            <Button variant="primary" onClick={() => setOpen(true)} className="flex-1 sm:flex-none"><Plus size={15} />New task</Button>
          </div>
        }
      />

      <div className="mb-4 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <div className="flex-1"><Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tasks..." /></div>
          <button
            onClick={() => setFiltersOpen((v) => !v)}
            className={cn('md:hidden inline-flex h-10 items-center gap-2 rounded-[8px] border px-3 text-[12px]', activeFilterCount > 0 ? 'border-[#7A808A] bg-[var(--surface-hover)] text-[var(--text)]' : 'border-[var(--border-subtle)] text-[var(--text-muted)]')}
            aria-expanded={filtersOpen}
            aria-label="Toggle filters"
          >
            <SlidersHorizontal size={14} />{activeFilterCount > 0 ? activeFilterCount : 'Filter'}
          </button>
        </div>

        <div className={cn('flex flex-col gap-3 lg:flex-row lg:items-center', filtersOpen ? 'flex' : 'hidden md:flex')}>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <div className="sm:w-[150px]"><Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)}><option value="all">All statuses</option><option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done</option></Select></div>
            <div className="sm:w-[140px]"><Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as any)}><option value="all">All priorities</option>{priorities.map((p) => <option key={p} value={p}>{p}</option>)}</Select></div>
            <div className="sm:w-[170px]"><Select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)}><option value="all">All projects</option>{(projects ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></div>
            <div className="sm:w-[160px]"><Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}><option value="all">All categories</option>{(categories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></div>
            <div className="col-span-2 sm:col-span-1 sm:w-[140px]"><Select value={sortBy} onChange={(e) => setSortBy(e.target.value as any)}><option value="due">Sort: Due date</option><option value="priority">Sort: Priority</option><option value="created">Sort: Created</option></Select></div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex w-full sm:w-auto items-center gap-1 rounded-[10px] bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.05)] p-1">
            {([['list', LayoutList, 'List'], ['board', KanbanSquare, 'Board'], ['calendar', Calendar, 'Calendar']] as const).map(([id, Icon, label]) => (
              <button key={id} onClick={() => setView(id)} className={cn('inline-flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-[8px] px-3 py-2 sm:py-1.5 text-[12px] font-medium transition-colors', view === id ? 'bg-[rgba(255,255,255,0.1)] text-[var(--text)] shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text)]')}>
                <Icon size={14} />{label}
              </button>
            ))}
          </div>
          {selectedIds.size > 0 && view === 'list' && (
            <div className="flex w-full flex-wrap items-center gap-2 text-[12px] rounded-[10px] border border-[rgba(201,184,155,0.18)] bg-[rgba(23,25,27,0.96)] p-2.5 shadow-[var(--shadow-md)] animate-[fadeSlideUp_.16s_ease-out]">
              <span className="text-[var(--text)] font-medium px-1 tabular-nums">{selectedIds.size} selected</span>
              <button onClick={() => setSelectedIds(new Set())} className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text)] px-1">Clear</button>
              <span className="h-4 w-px bg-[var(--border-subtle)]" />
              <Select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value as TaskStatus)} className="w-[130px] h-8"><option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done</option></Select>
              <Button size="sm" variant="secondary" onClick={() => void bulkApply({ status: bulkStatus })}>Apply status</Button>
              <Select value={bulkPriority} onChange={(e) => setBulkPriority(e.target.value as Priority)} className="w-[120px] h-8">{priorities.map((p) => <option key={p} value={p}>{p}</option>)}</Select>
              <Button size="sm" variant="secondary" onClick={() => void bulkApply({ priority: bulkPriority })}>Apply priority</Button>
              <div className="hidden md:contents">
                <Select value={bulkCategory} onChange={(e) => setBulkCategory(e.target.value)} className="w-[150px] h-8"><option value="">No category</option>{(categories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
                <Button size="sm" variant="secondary" onClick={() => void bulkApply({ categoryId: bulkCategory || undefined })}>Apply category</Button>
                <Input value={bulkTag} onChange={(e) => setBulkTag(e.target.value)} placeholder="Tag" className="w-[120px] h-8" />
                <Button size="sm" variant="secondary" onClick={() => void bulkAddTag()} disabled={!bulkTag.trim()}><Tag size={13} />Add tag</Button>
              </div>
              <Button size="sm" variant="danger" onClick={() => void bulkDelete()}>Delete</Button>
            </div>
          )}
        </div>
      </div>

      {view === 'list' && (
        filtered.length === 0 ? (
          <EmptyState icon={<CheckCircle2 size={22} />} title={query || statusFilter !== 'all' || priorityFilter !== 'all' || projectFilter !== 'all' || categoryFilter !== 'all' ? 'No matching tasks' : 'No tasks yet'} description={query || statusFilter !== 'all' || priorityFilter !== 'all' || projectFilter !== 'all' || categoryFilter !== 'all' ? 'Try adjusting filters.' : 'Create a task to start organizing work in this space.'} action={!query && statusFilter === 'all' ? <Button variant="primary" onClick={() => setOpen(true)}><Plus size={15} />Create task</Button> : undefined} />
        ) : (
          <div className="overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
            <div className="hidden grid-cols-[36px_36px_minmax(0,1fr)_140px_120px_120px_140px_120px_44px] gap-3 border-b border-[var(--border-subtle)] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)] md:grid">
              <div><input type="checkbox" checked={allVisibleSelected()} onChange={toggleSelectAll} className="accent-[#D6D9DE]" /></div>
              <div></div><div>Task</div><div>Status</div><div>Priority</div><div>Due</div><div>Project</div><div>Category</div><div></div>
            </div>
            <ul className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((task) => {
                const overdue = isOverdue(task)
                return (
                  <li key={task.id} onContextMenu={(e) => { e.preventDefault(); setContextMenu({ x: e.clientX, y: e.clientY, task }) }} className="group grid grid-cols-[32px_minmax(0,1fr)_40px] items-start gap-2 px-3 py-3 sm:px-4 sm:gap-3 md:grid-cols-[36px_36px_minmax(0,1fr)_140px_120px_120px_140px_120px_44px] md:items-center hover:bg-[rgba(255,255,255,0.02)]">
                    <div className="hidden md:block pt-0.5 md:pt-0"><input type="checkbox" checked={selectedIds.has(task.id)} onChange={() => toggleSelect(task.id)} className="accent-[#D6D9DE]" /></div>
                    <button onClick={() => void toggle(task)} className="mt-0.5 md:mt-0 inline-flex h-8 w-8 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)]" aria-label="Toggle task">
                      {task.status === 'done' ? <CheckCircle2 size={20} className="text-[var(--success)]" /> : <Circle size={20} />}
                    </button>
                    <button className="min-w-0 text-left py-0.5" onClick={() => setSelectedTaskId(task.id)}>
                      <p className={cn('text-[14px] leading-6 text-[var(--text)]', task.status === 'done' && 'text-[var(--text-muted)] line-through decoration-[rgba(255,255,255,0.15)]')}>{task.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-muted)]">
                        <span className={cn('md:hidden capitalize', task.priority === 'urgent' ? 'text-[#D89A9A]' : task.priority === 'high' ? 'text-[var(--warn)]' : 'text-[var(--text-muted)]')}>{task.priority}</span>
                        {task.dueDate ? <span className={cn('md:hidden', overdue ? 'text-[#D89A9A]' : 'text-[var(--text-muted)]')}>{formatDateMedium(task.dueDate)}</span> : null}
                        {projectName(task.projectId) ? <span className="md:hidden truncate max-w-[140px]">{projectName(task.projectId)}</span> : null}
                        {task.startDate ? <span className="hidden md:inline">Start {formatDateMedium(task.startDate)}</span> : null}
                        {task.description ? <span className="hidden md:inline truncate max-w-[260px]">{task.description}</span> : null}
                        {(task.tags ?? []).slice(0,2).map((t) => <Badge key={t}>{t}</Badge>)}
                      </div>
                    </button>
                    <div className="hidden md:block">
                      <select value={task.status} onChange={(e) => void setStatus(task, e.target.value as TaskStatus)} className="h-8 w-full rounded-[6px] border border-[var(--border-subtle)] bg-transparent px-2 text-[12px] text-[var(--text-secondary)]">
                        <option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done</option>
                      </select>
                    </div>
                    <div className="hidden md:block"><span className={cn('text-[12px] capitalize', task.priority === 'urgent' ? 'text-[#D89A9A]' : task.priority === 'high' ? 'text-[var(--warn)]' : 'text-[var(--text-secondary)]')}>{task.priority}</span></div>
                    <div className="hidden md:block text-[12px]">{task.dueDate ? <span className={cn(overdue ? 'text-[#D89A9A]' : 'text-[var(--text-secondary)]')}>{formatDateMedium(task.dueDate)}</span> : <span className="text-[var(--text-muted)]">—</span>}</div>
                    <div className="hidden md:block text-[12px] text-[var(--text-secondary)] truncate">{projectName(task.projectId) ?? <span className="text-[var(--text-muted)]">—</span>}</div>
                    <div className="hidden md:block text-[12px] text-[var(--text-secondary)] truncate">{categoryName(task.categoryId) ?? <span className="text-[var(--text-muted)]">—</span>}</div>
                    <div className="flex items-start justify-end">
                      <button onClick={() => void remove(task)} className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[rgba(212,106,106,0.08)] hover:text-[#D89A9A]" aria-label="Delete task"><Trash2 size={15} /></button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      )}

      {view === 'board' && (
        <div className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory md:grid md:grid-cols-3 md:overflow-visible">
          {(['todo', 'in_progress', 'done'] as TaskStatus[]).map((status) => {
            const col = filtered.filter((t) => t.status === status)
            return (
              <div key={status} className="min-w-[82vw] snap-start rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] min-h-[320px] sm:min-w-[320px] md:min-w-0"
                onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move' }}
                onDrop={(e) => { e.preventDefault(); const id = dragTaskId || e.dataTransfer.getData('text/plain'); const task = (tasks ?? []).find((t) => t.id === id); if (task && task.status !== status) { void setStatus(task, status) } setDragTaskId(null) }}>
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-[var(--text)]">{STATUS_LABELS[status]}</span>
                    <span className="text-[11px] text-[var(--text-muted)] tabular-nums">{col.length}</span>
                  </div>
                </div>
                <div className="space-y-2 p-3">
                  {col.length === 0 ? <p className="px-2 py-6 text-center text-[12px] text-[var(--text-muted)]">No tasks</p> : col.map((task) => (
                    <div key={task.id} draggable onDragStart={(e) => { setDragTaskId(task.id); e.dataTransfer.setData('text/plain', task.id); e.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => setDragTaskId(null)}
                      className={cn('rounded-[8px] border border-[var(--border-subtle)] bg-[rgba(255,255,255,0.01)] p-3', dragTaskId === task.id && 'opacity-50')}>
                      <button onClick={() => setSelectedTaskId(task.id)} className="w-full text-left">
                        <p className="text-[13px] text-[var(--text)]">{task.title}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className={cn('text-[10px] uppercase tracking-[0.05em]', task.priority === 'urgent' ? 'text-[#D89A9A]' : task.priority === 'high' ? 'text-[var(--warn)]' : 'text-[var(--text-muted)]')}>{task.priority}</span>
                          {task.dueDate ? <span className={cn('text-[11px]', isOverdue(task) ? 'text-[#D89A9A]' : 'text-[var(--text-muted)]')}>{formatDateMedium(task.dueDate)}</span> : null}
                          {projectName(task.projectId) ? <span className="text-[11px] text-[var(--text-muted)] truncate">{projectName(task.projectId)}</span> : null}
                          {categoryName(task.categoryId) ? <span className="text-[11px] text-[var(--text-muted)] truncate">{categoryName(task.categoryId)}</span> : null}
                        </div>
                      </button>
                      <div className="mt-3 flex flex-wrap gap-1">
                        {status !== 'todo' && <button onClick={() => void setStatus(task, 'todo')} className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] hover:text-[var(--text)]">To do</button>}
                        {status !== 'in_progress' && <button onClick={() => void setStatus(task, 'in_progress')} className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] hover:text-[var(--text)]">In progress</button>}
                        {status !== 'done' && <button onClick={() => void setStatus(task, 'done')} className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] hover:text-[var(--text)]">Done</button>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {view === 'calendar' && (
        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
          <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-[15px] font-medium text-[var(--text)]">{monthCursor.toLocaleString(undefined, { month: 'long', year: 'numeric' })}</h2>
              <p className="text-[12px] text-[var(--text-muted)]">Tasks shown by due date.</p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={() => setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1))}><ChevronLeft size={14} /></Button>
              <Button size="sm" variant="secondary" onClick={() => { const d = new Date(); setMonthCursor(new Date(d.getFullYear(), d.getMonth(), 1)) }}>Today</Button>
              <Button size="sm" variant="ghost" onClick={() => setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1))}><ChevronRight size={14} /></Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[640px]">
          <div className="grid grid-cols-7 border-b border-[var(--border-subtle)]">
            {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((d) => <div key={d} className="px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">{d}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {monthDays(monthCursor.getFullYear(), monthCursor.getMonth()).map((day, i) => {
              const iso = toISODate(day)
              const inMonth = day.getMonth() === monthCursor.getMonth()
              const dayTasks = filtered.filter((t) => t.dueDate === iso)
              const isToday = iso === todayISO()
              return (
                <div key={i} className={cn('min-h-[110px] border-r border-b border-[var(--border-subtle)] p-2 last:border-r-0', !inMonth && 'bg-[rgba(255,255,255,0.01)]')}>
                  <div className={cn('mb-2 inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px]', isToday ? 'bg-[var(--primary)] text-[var(--primary-fg)] font-semibold' : inMonth ? 'text-[var(--text-secondary)]' : 'text-[var(--text-muted)]')}>{day.getDate()}</div>
                  <div className="space-y-1">
                    {dayTasks.slice(0,3).map((t) => (
                      <button key={t.id} onClick={() => setSelectedTaskId(t.id)} className={cn('block w-full truncate rounded-[4px] px-1.5 py-1 text-left text-[10px]', t.status === 'done' ? 'bg-[rgba(145,170,150,0.12)] text-[var(--success)]' : 'bg-[rgba(255,255,255,0.05)] text-[var(--text-secondary)]')}>
                        {t.title}
                      </button>
                    ))}
                    {dayTasks.length > 3 ? <div className="px-1 text-[10px] text-[var(--text-muted)]">+{dayTasks.length - 3} more</div> : null}
                  </div>
                </div>
              )
            })}
          </div>
            </div>
          </div>
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="New task" description="Add a task to the active space.">
        <div className="space-y-4">
          <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Title</label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What needs to be done?" autoFocus /></div>
          <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Description</label><TextArea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional details..." className="min-h-[80px]" /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Priority</label><Select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>{priorities.map((p) => <option key={p} value={p}>{p}</option>)}</Select></div>
            <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Project</label><Select value={projectId} onChange={(e) => setProjectId(e.target.value)}><option value="">No project</option>{(projects ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></div>
            <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Category</label><Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}><option value="">No category</option>{(categories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></div>
            <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Start date</label><Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
            <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Due date</label><Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></div>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => void createTask()} disabled={saving || !title.trim()}>{saving ? 'Creating...' : 'Create task'}</Button>
        </div>
      </Dialog>

      {contextMenu && (
        <div className="fixed inset-0 z-[70]" onClick={() => setContextMenu(null)} onContextMenu={(e) => { e.preventDefault(); setContextMenu(null) }}>
          <div className="absolute min-w-[180px] rounded-[10px] border border-[var(--border)] bg-[rgba(23,25,27,0.96)] p-1.5 shadow-[var(--shadow-lg)] backdrop-blur-md animate-[fadeIn_.12s_ease-out]" style={{ top: Math.min(contextMenu.y, window.innerHeight - 220), left: Math.min(contextMenu.x, window.innerWidth - 200) }} onClick={(e) => e.stopPropagation()}>
            <button onClick={() => { setSelectedTaskId(contextMenu.task.id); setContextMenu(null) }} className="flex w-full items-center rounded-[6px] px-2.5 py-2 text-left text-[13px] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]">Open</button>
            <button onClick={() => { void toggle(contextMenu.task); setContextMenu(null) }} className="flex w-full items-center rounded-[6px] px-2.5 py-2 text-left text-[13px] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]">{contextMenu.task.status === 'done' ? 'Mark as active' : 'Mark as done'}</button>
            <button onClick={() => { void setStatus(contextMenu.task, 'in_progress'); setContextMenu(null) }} className="flex w-full items-center rounded-[6px] px-2.5 py-2 text-left text-[13px] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]">Mark in progress</button>
            <div className="my-1 h-px bg-[var(--border-subtle)]" />
            <button onClick={() => { void remove(contextMenu.task); setContextMenu(null) }} className="flex w-full items-center rounded-[6px] px-2.5 py-2 text-left text-[13px] text-[#D89A9A] hover:bg-[rgba(199,127,127,0.08)]">Delete</button>
          </div>
        </div>
      )}

      <Dialog open={manageOpen} onClose={() => setManageOpen(false)} title="Task fields & categories" description="Manage categories and custom fields for tasks in this workspace." width="lg">
        <div className="space-y-6">
          <section>
            <h3 className="text-[13px] font-medium text-[var(--text)]">Categories</h3>
            <div className="mt-3 flex gap-2">
              <Input value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} placeholder="New category name" />
              <Button variant="secondary" onClick={() => void addCategory()} disabled={!newCategoryName.trim()}><FolderPlus size={14} />Add</Button>
            </div>
            <div className="mt-3 space-y-2">
              {(categories ?? []).length === 0 ? <p className="text-[12px] text-[var(--text-muted)]">No categories yet.</p> : (categories ?? []).map((c) => (
                <div key={c.id} className="flex items-center gap-2">
                  <Input defaultValue={c.name} onBlur={(e) => { if (e.target.value.trim() !== c.name) void renameCategory(c.id, e.target.value) }} className="h-9" />
                  <Button size="sm" variant="danger" onClick={() => void deleteCategory(c.id, c.name)}>Delete</Button>
                </div>
              ))}
            </div>
          </section>
          <section className="border-t border-[var(--border-subtle)] pt-5">
            <h3 className="text-[13px] font-medium text-[var(--text)]">Custom fields</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_140px_1fr_auto]">
              <Input value={newFieldName} onChange={(e) => setNewFieldName(e.target.value)} placeholder="Field name" />
              <Select value={newFieldType} onChange={(e) => setNewFieldType(e.target.value as CustomFieldType)}>
                <option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="boolean">Boolean</option><option value="select">Select</option>
              </Select>
              <Input value={newFieldOptions} onChange={(e) => setNewFieldOptions(e.target.value)} placeholder={newFieldType === 'select' ? 'Options, comma separated' : 'Options (select only)'} disabled={newFieldType !== 'select'} />
              <Button variant="secondary" onClick={() => void addField()} disabled={!newFieldName.trim() || (newFieldType === 'select' && !newFieldOptions.trim())}>Add field</Button>
            </div>
            <div className="mt-3 space-y-2">
              {(customFieldDefs ?? []).length === 0 ? <p className="text-[12px] text-[var(--text-muted)]">No custom fields yet.</p> : (customFieldDefs ?? []).map((f, i) => (
                <div key={f.id} className="rounded-[6px] border border-[var(--border-subtle)] px-3 py-2">
                  {editingFieldId === f.id ? (
                    <div className="grid gap-2 sm:grid-cols-[1fr_130px_1fr_auto_auto]">
                      <Input value={editFieldName} onChange={(e) => setEditFieldName(e.target.value)} />
                      <Select value={editFieldType} onChange={(e) => setEditFieldType(e.target.value as CustomFieldType)}>
                        <option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="boolean">Boolean</option><option value="select">Select</option>
                      </Select>
                      <Input value={editFieldOptions} onChange={(e) => setEditFieldOptions(e.target.value)} placeholder="Options (select only)" disabled={editFieldType !== 'select'} />
                      <Button size="sm" variant="primary" onClick={() => void saveField(f)}>Save</Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingFieldId(null)}>Cancel</Button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[13px] text-[var(--text)]">{f.name}</p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">{f.type}{f.options?.length ? ` · ${f.options.join(', ')}` : ''}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => void reorderField(f.id, -1)} disabled={i === 0} className="h-7 w-7 inline-flex items-center justify-center rounded-[4px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] disabled:opacity-30" title="Move up"><ChevronUp size={13} /></button>
                        <button onClick={() => void reorderField(f.id, 1)} disabled={i === (customFieldDefs ?? []).length - 1} className="h-7 w-7 inline-flex items-center justify-center rounded-[4px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] disabled:opacity-30" title="Move down"><ChevronDown size={13} /></button>
                        <button onClick={() => { setEditingFieldId(f.id); setEditFieldName(f.name); setEditFieldType(f.type); setEditFieldOptions((f.options ?? []).join(', ')) }} className="h-7 w-7 inline-flex items-center justify-center rounded-[4px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)]" title="Edit field"><Pencil size={13} /></button>
                        <Button size="sm" variant="danger" onClick={() => void removeField(f.id, f.name)}>Delete</Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </Dialog>

      <TaskDetailPanel
        task={selectedTask}
        projects={projects ?? []}
        objectives={objectives ?? []}
        categories={categories ?? []}
        customFieldDefs={customFieldDefs ?? []}
        onClose={() => setSelectedTaskId(null)}
        onChanged={refreshAll}
      />
    </div>
  )
}
