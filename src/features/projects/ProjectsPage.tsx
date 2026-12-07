import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, FolderKanban, Trash2 } from 'lucide-react'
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
import { projectsRepository } from '@/core/repositories/projects'
import { tasksRepository } from '@/core/repositories/tasks'
import type { ProjectStatus } from '@/types'
import { formatDateMedium } from '@/lib/date'

export function ProjectsPage() {
  const workspace = useAppStore((s) => s.workspace)
  const settings = useAppStore((s) => s.settings)
  const spaceId = settings?.activeSpaceId
  const { data: projects, refresh } = useRepoQuery(
    () => (spaceId ? projectsRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )
  const { data: tasks } = useRepoQuery(
    () => (spaceId ? tasksRepository.listBySpace(spaceId) : Promise.resolve([])),
    [spaceId],
  )
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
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
    if (!workspace || !spaceId || !name.trim()) return
    setSaving(true)
    try {
      await projectsRepository.create({ workspaceId: workspace.id, spaceId, name, description, targetDate: targetDate || undefined })
      setName(''); setDescription(''); setTargetDate(''); setOpen(false)
      await refresh()
      window.dispatchEvent(new CustomEvent('utra:data-changed'))
    } finally { setSaving(false) }
  }

  async function remove(id: string, projectName: string) {
    const ok = await confirmDialog({ title: 'Delete project', description: `Delete "${projectName}"? Linked tasks will remain but will no longer belong to this project.`, confirmLabel: 'Delete', tone: 'danger' })
    if (!ok) return
    await projectsRepository.remove(id)
    await refresh()
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }

  async function updateStatus(id: string, status: ProjectStatus) {
    await projectsRepository.update(id, { status })
    await refresh()
    window.dispatchEvent(new CustomEvent('utra:data-changed'))
  }

  const items = projects ?? []

  return (
    <div>
      <PageHeader eyebrow="Workspace" title="Projects" subtitle="Group related work and track outcomes over time." actions={<Button variant="primary" onClick={() => setOpen(true)}><Plus size={15} />New project</Button>} />
      {items.length === 0 ? (
        <EmptyState icon={<FolderKanban size={22} />} title="No projects yet" description="Create a project to organize related tasks and track progress." action={<Button variant="primary" onClick={() => setOpen(true)}><Plus size={15} />Create project</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((project) => {
            const projectTasks = (tasks ?? []).filter((t) => t.projectId === project.id)
            const done = projectTasks.filter((t) => t.status === 'done').length
            const total = projectTasks.length
            const pct = total > 0 ? Math.round((done / total) * 100) : (project.progressManual ?? 0)
            return (
              <div key={project.id} className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link to={`/projects/${project.id}`} className="text-[15px] font-medium text-[var(--text)] truncate hover:underline">{project.name}</Link>
                    {project.description ? <p className="mt-1 text-[13px] leading-6 text-[var(--text-secondary)] line-clamp-2">{project.description}</p> : <p className="mt-1 text-[13px] text-[var(--text-muted)]">No description.</p>}
                  </div>
                  <button onClick={() => void remove(project.id, project.name)} className="text-[var(--text-muted)] hover:text-[#E7A0A0]"><Trash2 size={15} /></button>
                </div>
                <div className="mt-4 flex items-center gap-2">
                  <Badge tone={project.status === 'active' ? 'success' : project.status === 'completed' ? 'info' : 'muted'}>{project.status}</Badge>
                  {project.targetDate ? <span className="text-[11px] text-[var(--text-muted)]">Target {formatDateMedium(project.targetDate)}</span> : null}
                </div>
                <div className="mt-5">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-2">
                    <span>Progress</span>
                    <span className="tabular-nums">{total > 0 ? `${done}/${total} tasks` : `${pct}%`}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#23272D]">
                    <div className="h-1.5 rounded-full bg-[#AEB4BD]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
                  <Select value={project.status} onChange={(e) => void updateStatus(project.id, e.target.value as ProjectStatus)}>
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                    <option value="completed">Completed</option>
                    <option value="archived">Archived</option>
                  </Select>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="New project" description="Create a project in the active space.">
        <div className="space-y-4">
          <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Name</label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Project name" autoFocus /></div>
          <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Description</label><TextArea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is this project about?" className="min-h-[80px]" /></div>
          <div><label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Target date</label><Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} /></div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => void create()} disabled={saving || !name.trim()}>{saving ? 'Creating...' : 'Create project'}</Button>
        </div>
      </Dialog>
    </div>
  )
}
