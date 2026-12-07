import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, SlidersHorizontal } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { projectsRepository } from '@/core/repositories/projects'
import { categoriesRepository } from '@/core/repositories/categories'
import { searchWorkspace, type SearchResults } from '@/core/search'
import { cn } from '@/lib/cn'

const TYPES = ['tasks', 'projects', 'habits', 'objectives', 'journal', 'notes', 'bookmarks'] as const
type SearchType = (typeof TYPES)[number]

const STATUS_OPTIONS = ['todo', 'in_progress', 'done', 'active', 'paused', 'completed', 'archived'] as const

const EMPTY: SearchResults = { tasks: [], projects: [], habits: [], objectives: [], journal: [], notes: [], bookmarks: [] }

function inDateRange(date: string | undefined, from: string, to: string): boolean {
  if (!from && !to) return true
  if (!date) return false
  const day = date.slice(0, 10)
  if (from && day < from) return false
  if (to && day > to) return false
  return true
}

export function SearchPage() {
  const spaceId = useAppStore((s) => s.settings?.activeSpaceId)
  const [q, setQ] = useState('')
  const [results, setResults] = useState<SearchResults>(EMPTY)
  const [loading, setLoading] = useState(false)
  const [enabled, setEnabled] = useState<Record<SearchType, boolean>>({ tasks: true, projects: true, habits: true, objectives: true, journal: true, notes: true, bookmarks: true })
  const [statusFilter, setStatusFilter] = useState('all')
  const [projectFilter, setProjectFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  const { data: projects } = useRepoQuery(() => (spaceId ? projectsRepository.listBySpace(spaceId) : Promise.resolve([])), [spaceId])
  const { data: categories } = useRepoQuery(() => (spaceId ? categoriesRepository.listBySpace(spaceId, 'task') : Promise.resolve([])), [spaceId])

  useEffect(() => {
    const query = q.trim()
    if (!query) { setResults(EMPTY); return }
    let cancelled = false
    setLoading(true)
    void searchWorkspace(query, 40).then((r) => { if (!cancelled) { setResults(r); setLoading(false) } })
    return () => { cancelled = true }
  }, [q])

  const filtered = useMemo<SearchResults>(() => {
    const statusMatch = (status: string) => statusFilter === 'all' || status === statusFilter
    const projectMatch = (id?: string) => projectFilter === 'all' || id === projectFilter
    const categoryMatch = (id?: string) => categoryFilter === 'all' || id === categoryFilter
    return {
      tasks: results.tasks.filter((t) => statusMatch(t.status) && projectMatch(t.projectId) && categoryMatch(t.categoryId) && inDateRange(t.dueDate ?? t.startDate ?? t.createdAt, dateFrom, dateTo)),
      projects: results.projects.filter((p) => statusMatch(p.status) && projectMatch(p.id) && categoryMatch(p.categoryId) && inDateRange(p.targetDate ?? p.createdAt, dateFrom, dateTo)),
      habits: results.habits.filter(() => statusFilter === 'all' && projectFilter === 'all' && categoryFilter === 'all' && inDateRange(undefined, dateFrom, dateTo)),
      objectives: results.objectives.filter((o) => statusMatch(o.status) && categoryMatch(o.categoryId) && inDateRange(o.targetDate ?? o.createdAt, dateFrom, dateTo)),
      journal: results.journal.filter((j) => projectMatch(j.projectId) && categoryMatch(j.categoryId) && inDateRange(j.date, dateFrom, dateTo)),
      notes: results.notes.filter((n) => projectMatch(n.projectId) && categoryMatch(n.categoryId) && inDateRange(n.updatedAt, dateFrom, dateTo)),
      bookmarks: results.bookmarks.filter((b) => projectMatch(b.projectId) && categoryMatch(b.categoryId) && inDateRange(b.createdAt, dateFrom, dateTo)),
    }
  }, [results, statusFilter, projectFilter, categoryFilter, dateFrom, dateTo])

  const total = filtered.tasks.length + filtered.projects.length + filtered.habits.length + filtered.objectives.length + filtered.journal.length + filtered.notes.length + filtered.bookmarks.length
  const hasQuery = q.trim().length > 0
  const filterCount = [statusFilter !== 'all', projectFilter !== 'all', categoryFilter !== 'all', !!dateFrom, !!dateTo].filter(Boolean).length

  function clearFilters() {
    setStatusFilter('all'); setProjectFilter('all'); setCategoryFilter('all'); setDateFrom(''); setDateTo('')
  }

  const Section = ({ title, children, count }: { title: string; children: React.ReactNode; count: number }) => count === 0 ? null : (
    <section className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4 sm:p-5">
      <h2 className="text-[14px] font-medium text-[var(--text)]">{title} <span className="font-normal text-[var(--text-muted)]">({count})</span></h2>
      <div className="mt-3 space-y-2">{children}</div>
    </section>
  )

  return (
    <div>
      <PageHeader eyebrow="System" title="Search" subtitle="Search and filter across tasks, projects, habits, objectives, journal, and notes." />
      <div className="mb-4">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the active workspace..." autoFocus />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {TYPES.map((type) => (
          <button key={type} onClick={() => setEnabled((p) => ({ ...p, [type]: !p[type] }))} className={cn('rounded-[8px] border px-3 py-2 text-[12px] capitalize min-h-[36px]', enabled[type] ? 'border-[#7A808A] bg-[var(--surface-hover)] text-[var(--text)]' : 'border-[var(--border-subtle)] text-[var(--text-muted)]')}>
            {type}
          </button>
        ))}
        <Button size="sm" variant={showFilters || filterCount > 0 ? 'secondary' : 'ghost'} onClick={() => setShowFilters((v) => !v)}>
          <SlidersHorizontal size={14} />Filters{filterCount > 0 ? ` (${filterCount})` : ''}
        </Button>
        {filterCount > 0 ? <Button size="sm" variant="ghost" onClick={clearFilters}>Clear</Button> : null}
      </div>

      {showFilters ? (
        <div className="mb-5 grid gap-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Status</label>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">Any status</option>
              {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Project</label>
            <Select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)}>
              <option value="all">Any project</option>
              {(projects ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Category</label>
            <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="all">Any category</option>
              {(categories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">From</label>
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">To</label>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
        </div>
      ) : null}

      {!hasQuery ? (
        <EmptyState icon={<Search size={22} />} title="Search your workspace" description="Type to find tasks, projects, habits, objectives, journal entries, and notes." />
      ) : loading ? (
        <p className="text-[13px] text-[var(--text-muted)]">Searching...</p>
      ) : total === 0 ? (
        <EmptyState icon={<Search size={22} />} title="No results" description={filterCount > 0 ? `No matches for "${q.trim()}" with the current filters.` : `No matches for "${q.trim()}".`} />
      ) : (
        <div className="space-y-4">
          {enabled.tasks && <Section title="Tasks" count={filtered.tasks.length}>
            {filtered.tasks.map((t) => <Link key={t.id} to={`/tasks/${t.id}`} className="block rounded-[8px] border border-[var(--border-subtle)] px-3 py-3 text-[13px] text-[var(--text)] hover:bg-[var(--surface)]"><span className="mr-2">{t.title}</span><span className="text-[11px] text-[var(--text-muted)]">{t.status.replace('_', ' ')}</span></Link>)}
          </Section>}
          {enabled.projects && <Section title="Projects" count={filtered.projects.length}>
            {filtered.projects.map((p) => <Link key={p.id} to={`/projects/${p.id}`} className="block rounded-[8px] border border-[var(--border-subtle)] px-3 py-3 text-[13px] text-[var(--text)] hover:bg-[var(--surface)]"><span className="mr-2">{p.name}</span><span className="text-[11px] text-[var(--text-muted)]">{p.status}</span></Link>)}
          </Section>}
          {enabled.habits && <Section title="Habits" count={filtered.habits.length}>
            {filtered.habits.map((h) => <Link key={h.id} to={`/habits?habit=${h.id}`} className="block rounded-[8px] border border-[var(--border-subtle)] px-3 py-3 text-[13px] text-[var(--text)] hover:bg-[var(--surface)]">{h.name}</Link>)}
          </Section>}
          {enabled.objectives && <Section title="Objectives" count={filtered.objectives.length}>
            {filtered.objectives.map((o) => <Link key={o.id} to={`/objectives/${o.id}`} className="block rounded-[8px] border border-[var(--border-subtle)] px-3 py-3 text-[13px] text-[var(--text)] hover:bg-[var(--surface)]"><span className="mr-2">{o.title}</span><span className="text-[11px] text-[var(--text-muted)]">{o.status}</span></Link>)}
          </Section>}
          {enabled.journal && <Section title="Journal" count={filtered.journal.length}>
            {filtered.journal.map((j) => <Link key={j.id} to={`/journal/${j.id}`} className="block rounded-[8px] border border-[var(--border-subtle)] px-3 py-3 text-[13px] text-[var(--text)] hover:bg-[var(--surface)]">{j.title || j.date}</Link>)}
          </Section>}
          {enabled.notes && <Section title="Notes" count={filtered.notes.length}>
            {filtered.notes.map((n) => <Link key={n.id} to={`/knowledge/${n.id}`} className="block rounded-[8px] border border-[var(--border-subtle)] px-3 py-3 text-[13px] text-[var(--text)] hover:bg-[var(--surface)]">{n.title}</Link>)}
          </Section>}
          {enabled.bookmarks && <Section title="Bookmarks" count={filtered.bookmarks.length}>
            {filtered.bookmarks.map((b) => <Link key={b.id} to={`/knowledge?bookmark=${b.id}`} className="block rounded-[8px] border border-[var(--border-subtle)] px-3 py-3 text-[13px] text-[var(--text)] hover:bg-[var(--surface)]"><span className="mr-2">{b.title}</span><span className="text-[11px] text-[var(--text-muted)] truncate">{b.url}</span></Link>)}
          </Section>}
        </div>
      )}
    </div>
  )
}
