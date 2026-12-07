import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Target, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, TextArea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Badge } from '@/components/ui/Badge'
import { confirmDialog } from '@/components/ui/ConfirmDialog'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { db } from '@/core/database/db'
import { createId } from '@/lib/id'
import { nowISO } from '@/lib/date'
import type { Objective, ObjectiveStatus } from '@/types'
import { formatDateMedium } from '@/lib/date'

async function listObjectives(spaceId: string): Promise<Objective[]> {
  return db.objectives.where('spaceId').equals(spaceId).reverse().sortBy('createdAt')
}

export function ObjectivesPage() {
  const workspace = useAppStore((s) => s.workspace)
  const settings = useAppStore((s) => s.settings)
  const spaceId = settings?.activeSpaceId
  const { data: objectives, refresh } = useRepoQuery(
    () => (spaceId ? listObjectives(spaceId) : Promise.resolve([])),
    [spaceId],
  )
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [targetDate, setTargetDate] = useState('')
  const [saving, setSaving] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setOpen(true)
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams])

  async function create() {
    if (!workspace || !spaceId || !title.trim()) return
    setSaving(true)
    try {
      const now = nowISO()
      const obj: Objective = {
        id: createId(),
        workspaceId: workspace.id,
        spaceId,
        title: title.trim(),
        description: description.trim() || undefined,
        status: 'active',
        targetDate: targetDate || undefined,
        tags: [],
        createdAt: now,
        updatedAt: now,
      }
      await db.objectives.add(obj)
      setTitle(''); setDescription(''); setTargetDate(''); setOpen(false)
      await refresh()
    } finally { setSaving(false) }
  }

  async function updateStatus(id: string, status: ObjectiveStatus) {
    const existing = await db.objectives.get(id)
    if (!existing) return
    await db.objectives.put({ ...existing, status, updatedAt: nowISO() })
    await refresh()
  }

  async function remove(id: string, name: string) {
    const ok = await confirmDialog({ title: 'Delete objective', description: `Delete "${name}"?`, confirmLabel: 'Delete', tone: 'danger' })
    if (!ok) return
    await db.objectives.delete(id)
    await refresh()
  }

  const items = objectives ?? []

  return (
    <div>
      <PageHeader eyebrow="Workspace" title="Objectives" subtitle="Define long-term direction and track meaningful outcomes." actions={<Button variant="primary" onClick={() => setOpen(true)}><Plus size={15} />New objective</Button>} />
      {items.length === 0 ? (
        <EmptyState icon={<Target size={22} />} title="No objectives yet" description="Create an objective to define what progress means in this space." action={<Button variant="primary" onClick={() => setOpen(true)}><Plus size={15} />Create objective</Button>} />
      ) : (
        <div className="space-y-3">
          {items.map((obj) => (
            <div key={obj.id} className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link to={`/objectives/${obj.id}`} className="text-[15px] font-medium text-[var(--text)] hover:underline">{obj.title}</Link>
                    <Badge tone={obj.status === 'active' ? 'success' : obj.status === 'completed' ? 'info' : 'muted'}>{obj.status}</Badge>
                  </div>
                  {obj.description ? <p className="mt-2 text-[13px] leading-6 text-[var(--text-secondary)]">{obj.description}</p> : null}
                  {obj.targetDate ? <p className="mt-2 text-[12px] text-[var(--text-muted)]">Target: {formatDateMedium(obj.targetDate)}</p> : null}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Select value={obj.status} onChange={(e) => void updateStatus(obj.id, e.target.value as ObjectiveStatus)} className="w-[140px]">
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                    <option value="completed">Completed</option>
                    <option value="archived">Archived</option>
                  </Select>
                  <button onClick={() => void remove(obj.id, obj.title)} className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[rgba(212,106,106,0.08)] hover:text-[#E7A0A0]"><Trash2 size={15} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="New objective" description="Define an objective for this space.">
        <div className="space-y-4">
          <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Title</label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What do you want to achieve?" autoFocus /></div>
          <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Description</label><TextArea value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[80px]" /></div>
          <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Target date</label><Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} /></div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => void create()} disabled={saving || !title.trim()}>{saving ? 'Creating...' : 'Create objective'}</Button>
        </div>
      </Dialog>
    </div>
  )
}
