import { useMemo, useState } from 'react'
import { History, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/ui/PageHeader'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { EmptyState } from '@/components/ui/EmptyState'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { db } from '@/core/database/db'
import { formatDateMedium } from '@/lib/date'

function labelForType(type: string) {
  return type.replace(/[._]/g, ' ')
}

function hrefForEvent(entityType: string, entityId: string): string | null {
  switch (entityType) {
    case 'project': return `/projects/${entityId}`
    case 'objective': return `/objectives/${entityId}`
    case 'task': return `/tasks/${entityId}`
    case 'habit': return '/habits'
    case 'journal': return `/journal/${entityId}`
    case 'note': return `/knowledge/${entityId}`
    case 'bookmark': return `/knowledge?bookmark=${entityId}`
    case 'transaction': return '/finance'
    default: return null
  }
}

export function ActivityPage() {
  const spaceId = useAppStore((s) => s.settings?.activeSpaceId)
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [entityFilter, setEntityFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const { data: events } = useRepoQuery(async () => {
    if (!spaceId) return []
    return db.activityEvents.where('spaceId').equals(spaceId).reverse().sortBy('createdAt')
  }, [spaceId])

  const items = events ?? []
  const types = useMemo(() => Array.from(new Set(items.map((e) => e.type))).sort(), [items])
  const entityTypes = useMemo(() => Array.from(new Set(items.map((e) => e.entityType))).sort(), [items])
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter((e) => {
      if (typeFilter !== 'all' && e.type !== typeFilter) return false
      if (entityFilter !== 'all' && e.entityType !== entityFilter) return false
      const day = e.createdAt.slice(0, 10)
      if (dateFrom && day < dateFrom) return false
      if (dateTo && day > dateTo) return false
      if (!q) return true
      const meta = JSON.stringify(e.meta ?? {}).toLowerCase()
      return e.type.toLowerCase().includes(q) || e.entityType.toLowerCase().includes(q) || meta.includes(q)
    })
  }, [items, query, typeFilter, entityFilter, dateFrom, dateTo])

  return (
    <div>
      <PageHeader eyebrow="System" title="Activity" subtitle="A local history of meaningful actions across the active space." />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="flex-1"><Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter activity..." /></div>
        <div className="w-full sm:w-[220px]">
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="all">All event types</option>
            {types.map((t) => <option key={t} value={t}>{labelForType(t)}</option>)}
          </Select>
        </div>
        <div className="w-full sm:w-[170px]">
          <Select value={entityFilter} onChange={(e) => setEntityFilter(e.target.value)}>
            <option value="all">All entities</option>
            {entityTypes.map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
        </div>
        <div className="w-full sm:w-[160px]"><Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} aria-label="Activity from date" /></div>
        <div className="w-full sm:w-[160px]"><Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} aria-label="Activity to date" /></div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<History size={22} />} title={items.length === 0 ? 'No activity yet' : 'No matching activity'} description={items.length === 0 ? 'Actions like task/project/habit updates will appear here.' : 'Try a different filter.'} />
      ) : (
        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
          <ul className="divide-y divide-[var(--border-subtle)]">
            {filtered.slice(0, 200).map((e) => (
              <li key={e.id} className="flex items-start gap-3 px-4 py-3">
                <div className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#7A808A]" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="text-[13px] text-[var(--text)] capitalize">{labelForType(e.type)}</p>
                    <span className="text-[11px] text-[var(--text-muted)]">{e.entityType}</span>
                    {hrefForEvent(e.entityType, e.entityId) ? (
                      <Link to={hrefForEvent(e.entityType, e.entityId)!} className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"><ExternalLink size={11} />Open</Link>
                    ) : null}
                  </div>
                  {e.meta && typeof e.meta === 'object' && 'title' in (e.meta as any) && (e.meta as any).title ? (
                    <p className="mt-0.5 text-[12px] text-[var(--text-secondary)] truncate">{String((e.meta as any).title)}</p>
                  ) : e.meta && typeof e.meta === 'object' && 'name' in (e.meta as any) && (e.meta as any).name ? (
                    <p className="mt-0.5 text-[12px] text-[var(--text-secondary)] truncate">{String((e.meta as any).name)}</p>
                  ) : null}
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[11px] text-[var(--text-muted)]">{formatDateMedium(e.createdAt.slice(0,10))}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{new Date(e.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
