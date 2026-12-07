import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom'
import {
  Plus,
  Library,
  Bookmark as BookmarkIcon,
  Trash2,
  Search,
  Save,
  Link2,
  FolderPlus,
  ExternalLink,
  StickyNote,
} from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, TextArea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { confirmDialog } from '@/components/ui/ConfirmDialog'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { notesRepository, bookmarksRepository } from '@/core/repositories/knowledge'
import { categoriesRepository } from '@/core/repositories/categories'
import { tasksRepository } from '@/core/repositories/tasks'
import { projectsRepository } from '@/core/repositories/projects'
import { objectivesRepository } from '@/core/repositories/objectives'
import type { Bookmark, Note } from '@/types'
import { formatDateMedium } from '@/lib/date'
import { cn } from '@/lib/cn'

type Tab = 'notes' | 'bookmarks'

interface NoteForm {
  title: string
  content: string
  categoryId: string
  tags: string
  taskId: string
  projectId: string
  objectiveId: string
}

interface BookmarkForm {
  title: string
  url: string
  description: string
  categoryId: string
  tags: string
  taskId: string
  projectId: string
  objectiveId: string
}

const emptyNote = (): NoteForm => ({ title: '', content: '', categoryId: '', tags: '', taskId: '', projectId: '', objectiveId: '' })
const emptyBookmark = (): BookmarkForm => ({ title: '', url: '', description: '', categoryId: '', tags: '', taskId: '', projectId: '', objectiveId: '' })

function noteToForm(note: Note): NoteForm {
  return {
    title: note.title,
    content: note.content,
    categoryId: note.categoryId ?? '',
    tags: (note.tags ?? []).join(', '),
    taskId: note.taskId ?? '',
    projectId: note.projectId ?? '',
    objectiveId: note.objectiveId ?? '',
  }
}

function bookmarkToForm(bookmark: Bookmark): BookmarkForm {
  return {
    title: bookmark.title,
    url: bookmark.url,
    description: bookmark.description ?? '',
    categoryId: bookmark.categoryId ?? '',
    tags: (bookmark.tags ?? []).join(', '),
    taskId: bookmark.taskId ?? '',
    projectId: bookmark.projectId ?? '',
    objectiveId: bookmark.objectiveId ?? '',
  }
}

function splitTags(value: string): string[] {
  return value
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
}

export function KnowledgePage() {
  const workspace = useAppStore((s) => s.workspace)
  const settings = useAppStore((s) => s.settings)
  const spaceId = settings?.activeSpaceId
  const { id } = useParams<{ id?: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const bookmarkParam = searchParams.get('bookmark')
  const newRequested = searchParams.get('new')
  const navigate = useNavigate()

  const { data: notes, refresh: refreshNotes } = useRepoQuery(
    () => (spaceId ? notesRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )
  const { data: bookmarks, refresh: refreshBookmarks } = useRepoQuery(
    () => (spaceId ? bookmarksRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )
  const { data: categories, refresh: refreshCategories } = useRepoQuery(
    () => (spaceId ? categoriesRepository.listBySpace(spaceId, 'note') : Promise.resolve([])),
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

  const [tab, setTab] = useState<Tab>(bookmarkParam ? 'bookmarks' : 'notes')
  const [noteForm, setNoteForm] = useState<NoteForm>(emptyNote)
  const [bookmarkForm, setBookmarkForm] = useState<BookmarkForm>(emptyBookmark)
  const [activeNoteId, setActiveNoteId] = useState<string | null>(id ?? null)
  const [activeBookmarkId, setActiveBookmarkId] = useState<string | null>(bookmarkParam)
  const [noteDirty, setNoteDirty] = useState(false)
  const [bookmarkDirty, setBookmarkDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')
  const [bookmarkDialogOpen, setBookmarkDialogOpen] = useState(false)
  const [newBookmark, setNewBookmark] = useState({ title: '', url: '', description: '' })

  const noteRef = useRef(noteForm)
  noteRef.current = noteForm
  const bookmarkRef = useRef(bookmarkForm)
  bookmarkRef.current = bookmarkForm
  const activeNoteIdRef = useRef(activeNoteId)
  activeNoteIdRef.current = activeNoteId
  const activeBookmarkIdRef = useRef(activeBookmarkId)
  activeBookmarkIdRef.current = activeBookmarkId
  const loadedNoteRef = useRef<string | null>(null)
  const loadedBookmarkRef = useRef<string | null>(null)
  const savingRef = useRef(false)

  const noteItems = notes ?? []
  const bookmarkItems = bookmarks ?? []
  const newHandledRef = useRef(false)

  // Create a fresh note when the command palette requests ?new=1.
  useEffect(() => {
    if (!newRequested) {
      newHandledRef.current = false
      return
    }
    if (newHandledRef.current) return
    newHandledRef.current = true
    setSearchParams({}, { replace: true })
    void createNote()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newRequested])

  // Load a note from the route so /knowledge/:id deep links work.
  useEffect(() => {
    if (!id) {
      setActiveNoteId(null)
      return
    }
    if (loadedNoteRef.current === id) return
    const note = noteItems.find((item) => item.id === id)
    if (!note) return
    loadedNoteRef.current = id
    setActiveNoteId(id)
    setNoteForm(noteToForm(note))
    setNoteDirty(false)
    setSavedAt(null)
  }, [id, noteItems])

  // Load a bookmark selected through the ?bookmark= query.
  useEffect(() => {
    if (!bookmarkParam) return
    if (loadedBookmarkRef.current === bookmarkParam) return
    const bookmark = bookmarkItems.find((item) => item.id === bookmarkParam)
    if (!bookmark) return
    loadedBookmarkRef.current = bookmarkParam
    setTab('bookmarks')
    setActiveBookmarkId(bookmarkParam)
    setBookmarkForm(bookmarkToForm(bookmark))
    setBookmarkDirty(false)
    setSavedAt(null)
  }, [bookmarkParam, bookmarkItems])

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase()
    return noteItems.filter((note) => {
      if (categoryFilter !== 'all' && note.categoryId !== categoryFilter) return false
      if (!q) return true
      return `${note.title} ${note.content} ${(note.tags ?? []).join(' ')}`.toLowerCase().includes(q)
    })
  }, [noteItems, query, categoryFilter])

  const filteredBookmarks = useMemo(() => {
    const q = query.trim().toLowerCase()
    return bookmarkItems.filter((bookmark) => {
      if (categoryFilter !== 'all' && bookmark.categoryId !== categoryFilter) return false
      if (!q) return true
      return `${bookmark.title} ${bookmark.url} ${bookmark.description ?? ''} ${(bookmark.tags ?? []).join(' ')}`
        .toLowerCase()
        .includes(q)
    })
  }, [bookmarkItems, query, categoryFilter])

  async function saveNote(): Promise<void> {
    if (savingRef.current) return
    const current = noteRef.current
    const noteId = activeNoteIdRef.current
    if (!noteId) return
    if (!current.title.trim() && !current.content.trim()) return
    savingRef.current = true
    setSaving(true)
    const snapshot = JSON.stringify(current)
    try {
      await notesRepository.update(noteId, {
        title: current.title.trim() || 'Untitled note',
        content: current.content,
        categoryId: current.categoryId || undefined,
        tags: splitTags(current.tags),
        taskId: current.taskId || undefined,
        projectId: current.projectId || undefined,
        objectiveId: current.objectiveId || undefined,
      })
      await refreshNotes()
      setSavedAt(new Date().toISOString())
      if (JSON.stringify(noteRef.current) === snapshot) setNoteDirty(false)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  async function saveBookmark(): Promise<void> {
    if (savingRef.current) return
    const current = bookmarkRef.current
    const bookmarkId = activeBookmarkIdRef.current
    if (!bookmarkId || !current.title.trim() || !current.url.trim()) return
    savingRef.current = true
    setSaving(true)
    const snapshot = JSON.stringify(current)
    try {
      await bookmarksRepository.update(bookmarkId, {
        title: current.title.trim(),
        url: current.url.trim(),
        description: current.description,
        categoryId: current.categoryId || undefined,
        tags: splitTags(current.tags),
        taskId: current.taskId || undefined,
        projectId: current.projectId || undefined,
        objectiveId: current.objectiveId || undefined,
      })
      await refreshBookmarks()
      setSavedAt(new Date().toISOString())
      if (JSON.stringify(bookmarkRef.current) === snapshot) setBookmarkDirty(false)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  // Debounced autosave for notes.
  useEffect(() => {
    if (!noteDirty || !activeNoteId) return
    const timer = window.setTimeout(() => { void saveNote() }, 900)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteForm, noteDirty, activeNoteId])

  // Debounced autosave for bookmarks.
  useEffect(() => {
    if (!bookmarkDirty || !activeBookmarkId) return
    const timer = window.setTimeout(() => { void saveBookmark() }, 900)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookmarkForm, bookmarkDirty, activeBookmarkId])

  function updateNote(patch: Partial<NoteForm>) {
    setNoteForm((current) => ({ ...current, ...patch }))
    setNoteDirty(true)
  }

  function updateBookmark(patch: Partial<BookmarkForm>) {
    setBookmarkForm((current) => ({ ...current, ...patch }))
    setBookmarkDirty(true)
  }

  function selectTab(next: Tab) {
    setTab(next)
    setQuery('')
    setCategoryFilter('all')
    if (next === 'notes' && bookmarkParam) setSearchParams({}, { replace: true })
    if (next === 'bookmarks' && id) navigate('/knowledge')
  }

  async function createNote() {
    if (!workspace || !spaceId) return
    const note = await notesRepository.create({
      workspaceId: workspace.id,
      spaceId,
      title: 'Untitled note',
      content: '',
    })
    loadedNoteRef.current = note.id
    setTab('notes')
    setActiveNoteId(note.id)
    setNoteForm(noteToForm(note))
    setNoteDirty(false)
    setSavedAt(null)
    await refreshNotes()
    navigate(`/knowledge/${note.id}`)
  }

  async function openNote(note: Note) {
    loadedNoteRef.current = note.id
    setActiveNoteId(note.id)
    setNoteForm(noteToForm(note))
    setNoteDirty(false)
    setSavedAt(null)
    setTab('notes')
    navigate(`/knowledge/${note.id}`)
  }

  async function removeNote(note: Note) {
    const ok = await confirmDialog({
      title: 'Delete note',
      description: `Delete "${note.title}"? This cannot be undone.`,
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    await notesRepository.remove(note.id)
    if (activeNoteId === note.id) {
      loadedNoteRef.current = null
      setActiveNoteId(null)
      setNoteForm(emptyNote())
      setNoteDirty(false)
      navigate('/knowledge')
    }
    await refreshNotes()
  }

  async function createBookmark() {
    if (!workspace || !spaceId) return
    const title = newBookmark.title.trim()
    const url = newBookmark.url.trim()
    if (!title || !url) return
    const created = await bookmarksRepository.create({
      workspaceId: workspace.id,
      spaceId,
      title,
      url,
      description: newBookmark.description,
    })
    loadedBookmarkRef.current = created.id
    setBookmarkDialogOpen(false)
    setNewBookmark({ title: '', url: '', description: '' })
    setTab('bookmarks')
    setActiveBookmarkId(created.id)
    setBookmarkForm(bookmarkToForm(created))
    setBookmarkDirty(false)
    setSavedAt(null)
    await refreshBookmarks()
    setSearchParams({ bookmark: created.id }, { replace: true })
  }

  function openBookmark(bookmark: Bookmark) {
    loadedBookmarkRef.current = bookmark.id
    setTab('bookmarks')
    setActiveBookmarkId(bookmark.id)
    setBookmarkForm(bookmarkToForm(bookmark))
    setBookmarkDirty(false)
    setSavedAt(null)
    setSearchParams({ bookmark: bookmark.id }, { replace: true })
  }

  async function removeBookmark(bookmark: Bookmark) {
    const ok = await confirmDialog({
      title: 'Delete bookmark',
      description: `Delete "${bookmark.title}"? This cannot be undone.`,
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    await bookmarksRepository.remove(bookmark.id)
    if (activeBookmarkId === bookmark.id) {
      loadedBookmarkRef.current = null
      setActiveBookmarkId(null)
      setBookmarkForm(emptyBookmark())
      setBookmarkDirty(false)
      setSearchParams({}, { replace: true })
    }
    await refreshBookmarks()
  }

  async function addCategory() {
    if (!workspace || !spaceId || !newCategoryName.trim()) return
    const created = await categoriesRepository.create({
      workspaceId: workspace.id,
      spaceId,
      kind: 'note',
      name: newCategoryName,
    })
    setNewCategoryName('')
    setCategoryOpen(false)
    await refreshCategories()
    if (tab === 'notes') updateNote({ categoryId: created.id })
    else updateBookmark({ categoryId: created.id })
  }

  const noteOpen = Boolean(activeNoteId)
  const bookmarkOpen = Boolean(activeBookmarkId)
  const editorOpen = tab === 'notes' ? noteOpen : bookmarkOpen

  return (
    <div>
      <PageHeader
        eyebrow="Module"
        title="Knowledge"
        subtitle="Notes and references connected to the work they support."
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setBookmarkDialogOpen(true)}><BookmarkIcon size={15} />New bookmark</Button>
            <Button variant="primary" onClick={() => void createNote()}><Plus size={15} />New note</Button>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button
          onClick={() => selectTab('notes')}
          className={cn(
            'inline-flex items-center gap-2 rounded-[6px] border px-3 py-1.5 text-[12px]',
            tab === 'notes' ? 'border-[#7A808A] bg-[var(--surface-hover)] text-[var(--text)]' : 'border-[var(--border-subtle)] text-[var(--text-muted)]',
          )}
        >
          <StickyNote size={13} />Notes <span className="text-[var(--text-muted)]">{noteItems.length}</span>
        </button>
        <button
          onClick={() => selectTab('bookmarks')}
          className={cn(
            'inline-flex items-center gap-2 rounded-[6px] border px-3 py-1.5 text-[12px]',
            tab === 'bookmarks' ? 'border-[#7A808A] bg-[var(--surface-hover)] text-[var(--text)]' : 'border-[var(--border-subtle)] text-[var(--text-muted)]',
          )}
        >
          <BookmarkIcon size={13} />Bookmarks <span className="text-[var(--text-muted)]">{bookmarkItems.length}</span>
        </button>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <aside className="space-y-3">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tab === 'notes' ? 'Search notes...' : 'Search bookmarks...'}
              className="pl-9"
            />
          </div>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="all">All categories</option>
            {(categories ?? []).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </Select>

          {tab === 'notes' ? (
            noteItems.length === 0 ? (
              <EmptyState
                icon={<Library size={22} />}
                title="No notes yet"
                description="Create notes to capture knowledge, references, and ideas."
                action={<Button variant="primary" onClick={() => void createNote()}><Plus size={15} />Create note</Button>}
              />
            ) : filteredNotes.length === 0 ? (
              <p className="rounded-[8px] border border-[var(--border-subtle)] px-4 py-6 text-center text-[13px] text-[var(--text-muted)]">No notes match these filters.</p>
            ) : (
              <div className="space-y-2">
                {filteredNotes.map((note) => (
                  <button
                    key={note.id}
                    onClick={() => void openNote(note)}
                    className={cn(
                      'w-full rounded-[8px] border px-4 py-3 text-left transition-colors',
                      activeNoteId === note.id ? 'border-[#5A606A] bg-[var(--surface)]' : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:bg-[var(--surface)]',
                    )}
                  >
                    <p className="truncate text-[13px] font-medium text-[var(--text)]">{note.title || 'Untitled note'}</p>
                    <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-[var(--text-muted)]">{note.content || 'No content yet.'}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-[var(--text-muted)]">Updated {formatDateMedium(note.updatedAt.slice(0, 10))}</span>
                      {(note.tags ?? []).slice(0, 2).map((tag) => (
                        <span key={tag} className="rounded-[3px] border border-[var(--border-subtle)] px-1 py-0.5 text-[10px] text-[var(--text-muted)]">{tag}</span>
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            )
          ) : bookmarkItems.length === 0 ? (
            <EmptyState
              icon={<BookmarkIcon size={22} />}
              title="No bookmarks yet"
              description="Save links to references and tools you want to return to."
              action={<Button variant="primary" onClick={() => setBookmarkDialogOpen(true)}><Plus size={15} />Add bookmark</Button>}
            />
          ) : filteredBookmarks.length === 0 ? (
            <p className="rounded-[8px] border border-[var(--border-subtle)] px-4 py-6 text-center text-[13px] text-[var(--text-muted)]">No bookmarks match these filters.</p>
          ) : (
            <div className="space-y-2">
              {filteredBookmarks.map((bookmark) => (
                <button
                  key={bookmark.id}
                  onClick={() => openBookmark(bookmark)}
                  className={cn(
                    'w-full rounded-[8px] border px-4 py-3 text-left transition-colors',
                    activeBookmarkId === bookmark.id ? 'border-[#5A606A] bg-[var(--surface)]' : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:bg-[var(--surface)]',
                  )}
                >
                  <p className="truncate text-[13px] font-medium text-[var(--text)]">{bookmark.title}</p>
                  <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">{bookmark.url}</p>
                  {bookmark.description ? <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-[var(--text-secondary)]">{bookmark.description}</p> : null}
                </button>
              ))}
            </div>
          )}
        </aside>

        <section className="min-h-[420px] rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
          {editorOpen ? (
            tab === 'notes' ? (
              <div>
                <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                  <Input
                    value={noteForm.title}
                    onChange={(e) => updateNote({ title: e.target.value })}
                    onBlur={() => { if (noteDirty) void saveNote() }}
                    placeholder="Note title"
                    className="h-auto flex-1 border-0 bg-transparent px-0 text-[22px] font-semibold tracking-[-0.01em] shadow-none focus:ring-0"
                  />
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[var(--text-muted)]">{saving ? 'Saving…' : noteDirty ? 'Unsaved changes' : savedAt ? 'Saved' : 'Autosaves locally'}</span>
                    <Button size="sm" variant="secondary" onClick={() => void saveNote()} disabled={saving || !noteDirty}><Save size={13} />Save</Button>
                    {activeNoteId ? (
                      <button
                        onClick={() => { const note = noteItems.find((item) => item.id === activeNoteId); if (note) void removeNote(note) }}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[rgba(212,106,106,0.08)] hover:text-[#E7A0A0]"
                        aria-label="Delete note"
                      >
                        <Trash2 size={15} />
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="px-5 py-5">
                  <TextArea
                    value={noteForm.content}
                    onChange={(e) => updateNote({ content: e.target.value })}
                    onBlur={() => { if (noteDirty) void saveNote() }}
                    placeholder="Write your note. Markdown-style plain text is fine."
                    className="min-h-[300px] resize-y border-0 bg-transparent px-0 text-[15px] leading-8 shadow-none focus:ring-0"
                  />

                  <div className="mt-6 grid gap-4 border-t border-[var(--border-subtle)] pt-5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Category</label>
                      <div className="flex gap-2">
                        <Select value={noteForm.categoryId} onChange={(e) => updateNote({ categoryId: e.target.value })}>
                          <option value="">No category</option>
                          {(categories ?? []).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                        </Select>
                        <button onClick={() => setCategoryOpen(true)} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]" title="New category"><FolderPlus size={14} /></button>
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Tags (comma separated)</label>
                      <Input value={noteForm.tags} onChange={(e) => updateNote({ tags: e.target.value })} placeholder="research, reference" />
                    </div>
                  </div>

                  <LinkedContext
                    values={noteForm}
                    onChange={(patch) => updateNote(patch)}
                    tasks={tasks ?? []}
                    projects={projects ?? []}
                    objectives={objectives ?? []}
                  />
                </div>
              </div>
            ) : (
              <div>
                <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-[18px] font-semibold tracking-[-0.01em] text-[var(--text)]">{bookmarkForm.title || 'Bookmark'}</h2>
                    <a
                      href={bookmarkForm.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex max-w-full items-center gap-1.5 truncate text-[12px] text-[var(--text-secondary)] hover:underline"
                    >
                      <ExternalLink size={12} className="shrink-0" />
                      <span className="truncate">{bookmarkForm.url || 'No URL'}</span>
                    </a>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[var(--text-muted)]">{saving ? 'Saving…' : bookmarkDirty ? 'Unsaved changes' : savedAt ? 'Saved' : 'Autosaves locally'}</span>
                    <Button size="sm" variant="secondary" onClick={() => void saveBookmark()} disabled={saving || !bookmarkDirty}><Save size={13} />Save</Button>
                    {activeBookmarkId ? (
                      <button
                        onClick={() => { const bookmark = bookmarkItems.find((item) => item.id === activeBookmarkId); if (bookmark) void removeBookmark(bookmark) }}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[rgba(212,106,106,0.08)] hover:text-[#E7A0A0]"
                        aria-label="Delete bookmark"
                      >
                        <Trash2 size={15} />
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-4 px-5 py-5">
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Title</label>
                    <Input value={bookmarkForm.title} onChange={(e) => updateBookmark({ title: e.target.value })} onBlur={() => { if (bookmarkDirty) void saveBookmark() }} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">URL</label>
                    <Input value={bookmarkForm.url} onChange={(e) => updateBookmark({ url: e.target.value })} onBlur={() => { if (bookmarkDirty) void saveBookmark() }} placeholder="https://" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Description</label>
                    <TextArea value={bookmarkForm.description} onChange={(e) => updateBookmark({ description: e.target.value })} onBlur={() => { if (bookmarkDirty) void saveBookmark() }} className="min-h-[160px]" />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Category</label>
                      <div className="flex gap-2">
                        <Select value={bookmarkForm.categoryId} onChange={(e) => updateBookmark({ categoryId: e.target.value })}>
                          <option value="">No category</option>
                          {(categories ?? []).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                        </Select>
                        <button onClick={() => setCategoryOpen(true)} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]" title="New category"><FolderPlus size={14} /></button>
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Tags (comma separated)</label>
                      <Input value={bookmarkForm.tags} onChange={(e) => updateBookmark({ tags: e.target.value })} placeholder="tool, reading" />
                    </div>
                  </div>

                  <LinkedContext
                    values={bookmarkForm}
                    onChange={(patch) => updateBookmark(patch)}
                    tasks={tasks ?? []}
                    projects={projects ?? []}
                    objectives={objectives ?? []}
                  />
                </div>
              </div>
            )
          ) : (
            <div className="flex min-h-[420px] items-center justify-center px-6 text-center">
              <div>
                {tab === 'notes' ? <Library size={22} className="mx-auto mb-3 text-[var(--text-muted)]" /> : <BookmarkIcon size={22} className="mx-auto mb-3 text-[var(--text-muted)]" />}
                <p className="text-[14px] text-[var(--text-secondary)]">
                  {tab === 'notes' ? 'Select a note or create a new one.' : 'Select a bookmark or save a new reference.'}
                </p>
                <p className="mt-1 text-[12px] text-[var(--text-muted)]">Everything stays local and is searchable from the command palette.</p>
                <Button className="mt-4" variant="primary" onClick={() => (tab === 'notes' ? void createNote() : setBookmarkDialogOpen(true))}>
                  <Plus size={14} />{tab === 'notes' ? 'New note' : 'New bookmark'}
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>

      <Dialog open={categoryOpen} onClose={() => setCategoryOpen(false)} title="New knowledge category" description="Categories help organize notes and bookmarks within this space.">
        <Input
          value={newCategoryName}
          onChange={(e) => setNewCategoryName(e.target.value)}
          placeholder="Category name"
          autoFocus
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addCategory() } }}
        />
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setCategoryOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => void addCategory()} disabled={!newCategoryName.trim()}>Create</Button>
        </div>
      </Dialog>

      <Dialog open={bookmarkDialogOpen} onClose={() => setBookmarkDialogOpen(false)} title="New bookmark" description="Save a URL and connect it to related work.">
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Title</label>
            <Input value={newBookmark.title} onChange={(e) => setNewBookmark((current) => ({ ...current, title: e.target.value }))} placeholder="Reference title" autoFocus />
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">URL</label>
            <Input value={newBookmark.url} onChange={(e) => setNewBookmark((current) => ({ ...current, url: e.target.value }))} placeholder="https://" />
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Description</label>
            <TextArea value={newBookmark.description} onChange={(e) => setNewBookmark((current) => ({ ...current, description: e.target.value }))} placeholder="Why is this useful?" className="min-h-[90px]" />
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setBookmarkDialogOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => void createBookmark()} disabled={!newBookmark.title.trim() || !newBookmark.url.trim()}>Save bookmark</Button>
        </div>
      </Dialog>
    </div>
  )
}

interface LinkedValues {
  taskId: string
  projectId: string
  objectiveId: string
}

function LinkedContext({
  values,
  onChange,
  tasks,
  projects,
  objectives,
}: {
  values: LinkedValues
  onChange: (patch: Partial<LinkedValues>) => void
  tasks: Array<{ id: string; title: string; parentTaskId?: string }>
  projects: Array<{ id: string; name: string }>
  objectives: Array<{ id: string; title: string }>
}) {
  return (
    <div className="mt-5 border-t border-[var(--border-subtle)] pt-5">
      <div className="flex items-center gap-2">
        <Link2 size={14} className="text-[var(--text-muted)]" />
        <h3 className="text-[13px] font-medium text-[var(--text)]">Linked context</h3>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Select value={values.taskId} onChange={(e) => onChange({ taskId: e.target.value })}>
          <option value="">No task</option>
          {tasks.filter((task) => !task.parentTaskId).map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
        </Select>
        <Select value={values.projectId} onChange={(e) => onChange({ projectId: e.target.value })}>
          <option value="">No project</option>
          {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
        </Select>
        <Select value={values.objectiveId} onChange={(e) => onChange({ objectiveId: e.target.value })}>
          <option value="">No objective</option>
          {objectives.map((objective) => <option key={objective.id} value={objective.id}>{objective.title}</option>)}
        </Select>
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-[11px]">
        {values.taskId ? <Link to={`/tasks/${values.taskId}`} className="text-[var(--text-secondary)] hover:underline">Open task</Link> : null}
        {values.projectId ? <Link to={`/projects/${values.projectId}`} className="text-[var(--text-secondary)] hover:underline">Open project</Link> : null}
        {values.objectiveId ? <Link to={`/objectives/${values.objectiveId}`} className="text-[var(--text-secondary)] hover:underline">Open objective</Link> : null}
      </div>
    </div>
  )
}
