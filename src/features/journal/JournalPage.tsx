import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom'
import { Plus, BookOpen, Trash2, Search, Save, CalendarDays, Link2, FolderPlus } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, TextArea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { confirmDialog } from '@/components/ui/ConfirmDialog'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { journalRepository } from '@/core/repositories/journal'
import { categoriesRepository } from '@/core/repositories/categories'
import { projectsRepository } from '@/core/repositories/projects'
import { objectivesRepository } from '@/core/repositories/objectives'
import { tasksRepository } from '@/core/repositories/tasks'
import type { JournalEntry, ModuleId } from '@/types'
import { todayISO, formatDateMedium } from '@/lib/date'
import { cn } from '@/lib/cn'

interface JournalForm {
  title: string
  content: string
  date: string
  mood: number | undefined
  kind: 'daily' | 'freeform'
  categoryId: string
  tags: string
  taskId: string
  projectId: string
  objectiveId: string
}

const MOODS = [
  { value: 1, label: 'Rough' },
  { value: 2, label: 'Low' },
  { value: 3, label: 'Steady' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Excellent' },
]

function emptyForm(): JournalForm {
  return { title: '', content: '', date: todayISO(), mood: undefined, kind: 'daily', categoryId: '', tags: '', taskId: '', projectId: '', objectiveId: '' }
}

function formFromEntry(entry: JournalEntry): JournalForm {
  return {
    title: entry.title ?? '',
    content: entry.content,
    date: entry.date,
    mood: entry.mood,
    kind: entry.kind ?? 'freeform',
    categoryId: entry.categoryId ?? '',
    tags: (entry.tags ?? []).join(', '),
    taskId: entry.taskId ?? '',
    projectId: entry.projectId ?? '',
    objectiveId: entry.objectiveId ?? '',
  }
}

export function JournalPage() {
  const workspace = useAppStore((s) => s.workspace)
  const settings = useAppStore((s) => s.settings)
  const spaceId = settings?.activeSpaceId
  const { id } = useParams<{ id?: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const newRequested = searchParams.get('new')

  const { data: entries, refresh } = useRepoQuery(
    () => (spaceId ? journalRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )
  const { data: categories, refresh: refreshCategories } = useRepoQuery(
    () => (spaceId ? categoriesRepository.listBySpace(spaceId, 'journal') : Promise.resolve([])),
    [spaceId],
  )
  const { data: tasks } = useRepoQuery(
    () => (spaceId ? tasksRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )
  const { data: projects } = useRepoQuery(
    () => (spaceId ? projectsRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )
  const { data: objectives } = useRepoQuery(
    () => (spaceId ? objectivesRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )

  const [form, setForm] = useState<JournalForm>(emptyForm)
  const [activeId, setActiveId] = useState<string | null>(id ?? null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState<'all' | 'daily' | 'freeform'>('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')

  const formRef = useRef(form)
  formRef.current = form
  const activeIdRef = useRef(activeId)
  activeIdRef.current = activeId
  const loadedIdRef = useRef<string | null>(null)
  const savingRef = useRef(false)

  const items = entries ?? []
  const activeEntry = id ? items.find((entry) => entry.id === id) ?? null : null

  // Load an entry when the route id changes (deep links included).
  useEffect(() => {
    if (!id) return
    if (loadedIdRef.current === id) return
    const entry = items.find((item) => item.id === id)
    if (!entry) return
    loadedIdRef.current = id
    setActiveId(id)
    setForm(formFromEntry(entry))
    setDirty(false)
  }, [id, items])

  // Start a fresh entry when ?new=1 is present.
  useEffect(() => {
    if (!newRequested) return
    loadedIdRef.current = null
    setActiveId(null)
    setForm(emptyForm())
    setDirty(false)
    setSavedAt(null)
    setSearchParams({}, { replace: true })
  }, [newRequested, setSearchParams])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter((entry) => {
      if (kindFilter !== 'all' && (entry.kind ?? 'freeform') !== kindFilter) return false
      if (categoryFilter !== 'all' && entry.categoryId !== categoryFilter) return false
      if (!q) return true
      return `${entry.title ?? ''} ${entry.content} ${(entry.tags ?? []).join(' ')}`.toLowerCase().includes(q)
    })
  }, [items, query, kindFilter, categoryFilter])

  async function saveNow(): Promise<void> {
    if (savingRef.current) return
    const current = formRef.current
    const hasContent = current.content.trim().length > 0 || current.title.trim().length > 0
    if (!hasContent) return
    if (!workspace || !spaceId) return
    savingRef.current = true
    setSaving(true)
    const snapshot = JSON.stringify(current)
    try {
      const tags = current.tags.split(',').map((tag) => tag.trim()).filter(Boolean)
      const payload = {
        title: current.title.trim() || undefined,
        content: current.content,
        date: current.date,
        mood: current.mood,
        kind: current.kind,
        categoryId: current.categoryId || undefined,
        tags,
        taskId: current.taskId || undefined,
        projectId: current.projectId || undefined,
        objectiveId: current.objectiveId || undefined,
      }
      let entry: JournalEntry
      if (activeIdRef.current) {
        entry = await journalRepository.update(activeIdRef.current, payload)
      } else {
        entry = await journalRepository.create({ workspaceId: workspace.id, spaceId, ...payload })
        activeIdRef.current = entry.id
        loadedIdRef.current = entry.id
        setActiveId(entry.id)
        navigate(`/journal/${entry.id}`, { replace: true })
      }
      await refresh()
      setSavedAt(new Date().toISOString())
      if (JSON.stringify(formRef.current) === snapshot) setDirty(false)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  // Debounced autosave. Blur handlers also flush immediately.
  useEffect(() => {
    if (!dirty) return
    const timer = window.setTimeout(() => { void saveNow() }, 900)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, dirty])

  function update(patch: Partial<JournalForm>) {
    setForm((current) => ({ ...current, ...patch }))
    setDirty(true)
  }

  function startNew() {
    navigate('/journal?new=1')
  }

  function openEntry(entry: JournalEntry) {
    loadedIdRef.current = entry.id
    setActiveId(entry.id)
    setForm(formFromEntry(entry))
    setDirty(false)
    setSavedAt(null)
    navigate(`/journal/${entry.id}`)
  }

  async function remove(entry: JournalEntry) {
    const ok = await confirmDialog({ title: 'Delete journal entry', description: 'Delete this journal entry? This cannot be undone.', confirmLabel: 'Delete', tone: 'danger' })
    if (!ok) return
    await journalRepository.remove(entry.id)
    if (activeId === entry.id) {
      setActiveId(null); loadedIdRef.current = null; setForm(emptyForm()); setDirty(false)
      navigate('/journal')
    }
    await refresh()
  }

  async function addCategory() {
    if (!workspace || !spaceId || !newCategoryName.trim()) return
    const created = await categoriesRepository.create({ workspaceId: workspace.id, spaceId, kind: 'journal', name: newCategoryName })
    setNewCategoryName('')
    setCategoryOpen(false)
    await refreshCategories()
    update({ categoryId: created.id })
  }

  const editorOpen = Boolean(activeId) || dirty

  return (
    <div>
      <PageHeader
        eyebrow="Workspace"
        title="Journal"
        subtitle="A private, editorial space for daily reflection and freeform writing."
        actions={<Button variant="primary" onClick={startNew}><Plus size={15} />New entry</Button>}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <aside className="space-y-3">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search entries..." className="pl-9" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Select value={kindFilter} onChange={(e) => setKindFilter(e.target.value as typeof kindFilter)}>
              <option value="all">All entries</option>
              <option value="daily">Daily</option>
              <option value="freeform">Freeform</option>
            </Select>
            <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="all">All categories</option>
              {(categories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
          {items.length === 0 ? (
            <EmptyState icon={<BookOpen size={22} />} title="No journal entries yet" description="Write your first entry to start building a personal record." action={<Button variant="primary" onClick={startNew}><Plus size={15} />Write entry</Button>} />
          ) : filtered.length === 0 ? (
            <p className="rounded-[8px] border border-[var(--border-subtle)] px-4 py-6 text-center text-[13px] text-[var(--text-muted)]">No entries match these filters.</p>
          ) : (
            <div className="space-y-2">
              {filtered.map((entry) => (
                <button
                  key={entry.id}
                  onClick={() => openEntry(entry)}
                  className={cn('w-full rounded-[8px] border px-4 py-3 text-left transition-colors', activeId === entry.id ? 'border-[#5A606A] bg-[var(--surface)]' : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:bg-[var(--surface)]')}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate text-[13px] font-medium text-[var(--text)]">{entry.title || 'Untitled entry'}</p>
                    <span className="shrink-0 text-[11px] text-[var(--text-muted)]">{formatDateMedium(entry.date)}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-[var(--text-muted)]">{entry.content || 'No content.'}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">{entry.kind ?? 'freeform'}</span>
                    {entry.mood ? <span className="text-[10px] text-[var(--text-muted)]">· Mood {entry.mood}/5</span> : null}
                    {(entry.tags ?? []).slice(0, 2).map((tag) => <span key={tag} className="rounded-[3px] border border-[var(--border-subtle)] px-1 py-0.5 text-[10px] text-[var(--text-muted)]">{tag}</span>)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </aside>

        <section className="min-h-[420px] rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
          {editorOpen ? (
            <div>
              <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] px-4 sm:px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CalendarDays size={14} className="text-[var(--text-muted)] shrink-0" />
                    <Input type="date" value={form.date} onChange={(e) => update({ date: e.target.value })} className="h-9 w-[150px] max-w-full" />
                    <Select value={form.kind} onChange={(e) => update({ kind: e.target.value as 'daily' | 'freeform' })} className="h-9 w-[140px] max-w-full">
                      <option value="daily">Daily entry</option>
                      <option value="freeform">Freeform</option>
                    </Select>
                  </div>
                  <Input value={form.title} onChange={(e) => update({ title: e.target.value })} onBlur={() => { if (dirty) void saveNow() }} placeholder="Entry title (optional)" className="mt-3 h-auto border-0 bg-transparent px-0 text-[22px] font-semibold tracking-[-0.01em] shadow-none focus:ring-0" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[var(--text-muted)]">{saving ? 'Saving…' : dirty ? 'Unsaved changes' : savedAt ? 'Saved' : 'Autosaves locally'}</span>
                  <Button size="sm" variant="secondary" onClick={() => void saveNow()} disabled={saving || !dirty}><Save size={13} />Save</Button>
                  {activeId ? <button onClick={() => { const entry = items.find((item) => item.id === activeId); if (entry) void remove(entry) }} className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[rgba(212,106,106,0.08)] hover:text-[#E7A0A0]" aria-label="Delete entry"><Trash2 size={15} /></button> : null}
                </div>
              </div>

              <div className="px-4 sm:px-5 py-5">
                <TextArea
                  value={form.content}
                  onChange={(e) => update({ content: e.target.value })}
                  onBlur={() => { if (dirty) void saveNow() }}
                  placeholder="Write freely. Your entry is saved locally as you go."
                  className="min-h-[240px] sm:min-h-[320px] resize-y border-0 bg-transparent px-0 text-[15px] leading-8 shadow-none focus:ring-0"
                />

                <div className="mt-6 grid gap-4 border-t border-[var(--border-subtle)] pt-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Mood</label>
                    <div className="flex flex-wrap gap-1.5">
                      {MOODS.map((mood) => (
                        <button key={mood.value} type="button" onClick={() => update({ mood: form.mood === mood.value ? undefined : mood.value })} className={cn('rounded-[6px] border px-2.5 py-1.5 text-[12px]', form.mood === mood.value ? 'border-[#7A808A] bg-[var(--surface-hover)] text-[var(--text)]' : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text)]')}>
                          {mood.value} · {mood.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Category</label>
                    <div className="flex gap-2">
                      <Select value={form.categoryId} onChange={(e) => update({ categoryId: e.target.value })}>
                        <option value="">No category</option>
                        {(categories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </Select>
                      <button onClick={() => setCategoryOpen(true)} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]" title="New category"><FolderPlus size={14} /></button>
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Tags (comma separated)</label>
                    <Input value={form.tags} onChange={(e) => update({ tags: e.target.value })} placeholder="reflection, study, decision" />
                  </div>
                </div>

                <div className="mt-5 border-t border-[var(--border-subtle)] pt-5">
                  <div className="flex items-center gap-2">
                    <Link2 size={14} className="text-[var(--text-muted)]" />
                    <h3 className="text-[13px] font-medium text-[var(--text)]">Linked context</h3>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <Select value={form.taskId} onChange={(e) => update({ taskId: e.target.value })}>
                      <option value="">No task</option>
                      {(tasks ?? []).filter((t) => !t.parentTaskId).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                    </Select>
                    <Select value={form.projectId} onChange={(e) => update({ projectId: e.target.value })}>
                      <option value="">No project</option>
                      {(projects ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </Select>
                    <Select value={form.objectiveId} onChange={(e) => update({ objectiveId: e.target.value })}>
                      <option value="">No objective</option>
                      {(objectives ?? []).map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
                    </Select>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-3 text-[11px]">
                    {form.taskId ? <Link to={`/tasks/${form.taskId}`} className="text-[var(--text-secondary)] hover:underline">Open task</Link> : null}
                    {form.projectId ? <Link to={`/projects/${form.projectId}`} className="text-[var(--text-secondary)] hover:underline">Open project</Link> : null}
                    {form.objectiveId ? <Link to={`/objectives/${form.objectiveId}`} className="text-[var(--text-secondary)] hover:underline">Open objective</Link> : null}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex min-h-[420px] items-center justify-center px-6 text-center">
              <div>
                <BookOpen size={22} className="mx-auto mb-3 text-[var(--text-muted)]" />
                <p className="text-[14px] text-[var(--text-secondary)]">Select an entry or start a new one.</p>
                <p className="mt-1 text-[12px] text-[var(--text-muted)]">Your journal stays local and autosaves as you write.</p>
                <Button className="mt-4" variant="primary" onClick={startNew}><Plus size={14} />New entry</Button>
              </div>
            </div>
          )}
        </section>
      </div>

      <Dialog open={categoryOpen} onClose={() => setCategoryOpen(false)} title="New journal category" description="Categories help organize entries within this space.">
        <Input value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} placeholder="Category name" autoFocus onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addCategory() } }} />
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setCategoryOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => void addCategory()} disabled={!newCategoryName.trim()}>Create</Button>
        </div>
      </Dialog>
    </div>
  )
}

// Keep ModuleId imported type referenced for future route guards without changing runtime behaviour.
export type JournalModuleId = ModuleId
