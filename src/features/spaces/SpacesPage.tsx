import { useState } from 'react'
import { Plus, Archive, Pencil } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Input, TextArea } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { Icon } from '@/components/ui/Icon'
import { useAppStore } from '@/stores/app-store'
import { MODULES } from '@/lib/modules'
import type { ModuleId, Space } from '@/types'
import { cn } from '@/lib/cn'
import { confirmDialog } from '@/components/ui/ConfirmDialog'

const ICON_OPTIONS = ['User', 'GraduationCap', 'FolderKanban', 'Briefcase', 'Heart', 'Home', 'Dumbbell', 'Code', 'PenLine', 'BookOpen', 'Wallet', 'Target', 'Flame', 'Layers', 'Globe']

interface SpaceFormState {
  name: string
  description: string
  icon: string
  enabledModules: ModuleId[]
}

function formFromSpace(space?: Space): SpaceFormState {
  return {
    name: space?.name ?? '',
    description: space?.description ?? '',
    icon: space?.icon ?? 'Circle',
    enabledModules: space?.enabledModules ?? MODULES.filter((m) => !m.optional).map((m) => m.id),
  }
}

export function SpacesPage() {
  const spaces = useAppStore((s) => s.spaces)
  const createSpace = useAppStore((s) => s.createSpace)
  const updateSpace = useAppStore((s) => s.updateSpace)
  const settings = useAppStore((s) => s.settings)
  const setActiveSpace = useAppStore((s) => s.setActiveSpace)

  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<Space | null>(null)
  const [form, setForm] = useState<SpaceFormState>(formFromSpace())
  const [saving, setSaving] = useState(false)

  function openCreate() {
    setForm(formFromSpace())
    setCreateOpen(true)
  }

  function openEdit(space: Space) {
    setEditing(space)
    setForm(formFromSpace(space))
  }

  async function submitCreate() {
    if (!form.name.trim()) return
    setSaving(true)
    try {
      await createSpace({ name: form.name, description: form.description, icon: form.icon })
      // apply module config to the newest space by refreshing then updating? Easier: create then update.
      // createSpace refreshes store; we can find it after.
      const created = useAppStore.getState().spaces.find((s) => s.name === form.name.trim())
      if (created) {
        await updateSpace(created.id, { enabledModules: form.enabledModules })
      }
      setCreateOpen(false)
    } finally {
      setSaving(false)
    }
  }

  async function submitEdit() {
    if (!editing || !form.name.trim()) return
    setSaving(true)
    try {
      await updateSpace(editing.id, {
        name: form.name,
        description: form.description,
        icon: form.icon,
        enabledModules: form.enabledModules,
      })
      setEditing(null)
    } finally {
      setSaving(false)
    }
  }

  async function archive(space: Space) {
    const ok = await confirmDialog({ title: 'Archive space', description: `Archive "${space.name}"? It will be hidden from navigation. Data remains in the local database.`, confirmLabel: 'Archive', tone: 'danger' })
    if (!ok) return
    await updateSpace(space.id, { archived: true })
  }

  function toggleModule(moduleId: ModuleId) {
    setForm((f) => {
      const has = f.enabledModules.includes(moduleId)
      if (moduleId === 'overview') return f // overview always on
      return {
        ...f,
        enabledModules: has ? f.enabledModules.filter((m) => m !== moduleId) : [...f.enabledModules, moduleId],
      }
    })
  }

  const FormFields = (
    <div className="space-y-5">
      <div>
        <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Name</label>
        <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Personal" autoFocus />
      </div>
      <div>
        <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Description</label>
        <TextArea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What is this space for?" className="min-h-[72px]" />
      </div>
      <div>
        <label className="mb-2 block text-[12px] font-medium text-[var(--text-secondary)]">Icon</label>
        <div className="flex flex-wrap gap-2">
          {ICON_OPTIONS.map((icon) => (
            <button
              key={icon}
              type="button"
              onClick={() => setForm({ ...form, icon })}
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-[6px] border transition-colors',
                form.icon === icon ? 'border-[#7A808A] bg-[var(--surface-hover)] text-[var(--text)]' : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--border)]'
              )}
              title={icon}
            >
              <Icon name={icon} size={15} />
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="mb-2 block text-[12px] font-medium text-[var(--text-secondary)]">Enabled modules</label>
        <div className="grid gap-2 sm:grid-cols-2">
          {MODULES.map((m) => {
            const checked = form.enabledModules.includes(m.id)
            const locked = m.id === 'overview'
            return (
              <label key={m.id} className={cn('flex items-center gap-3 rounded-[6px] border px-3 py-2.5 text-[13px]', checked ? 'border-[var(--border)] bg-[rgba(255,255,255,0.02)]' : 'border-[var(--border-subtle)]', locked && 'opacity-70')}>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={locked}
                  onChange={() => toggleModule(m.id)}
                  className="h-4 w-4 accent-[#D6D9DE]"
                />
                <Icon name={m.icon} size={14} className="text-[var(--text-muted)]" />
                <span className="text-[var(--text)]">{m.label}</span>
              </label>
            )
          })}
        </div>
      </div>
    </div>
  )

  return (
    <div>
      <PageHeader
        eyebrow="System"
        title="Spaces"
        subtitle="Separate areas of your life while keeping everything in one system."
        actions={<Button variant="primary" onClick={openCreate}><Plus size={15} />New space</Button>}
      />

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {spaces.map((space) => {
          const isActive = settings?.activeSpaceId === space.id
          return (
            <div key={space.id} className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#1E2228] border border-[var(--border)] text-[var(--text-secondary)]">
                    <Icon name={space.icon} size={16} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-[15px] font-medium text-[var(--text)] truncate">{space.name}</h3>
                      {isActive ? <Badge tone="success">Active</Badge> : null}
                    </div>
                    <p className="mt-1 text-[13px] leading-6 text-[var(--text-secondary)]">{space.description || 'No description.'}</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {space.enabledModules.slice(0, 6).map((id) => {
                  const mod = MODULES.find((m) => m.id === id)
                  return mod ? <Badge key={id}>{mod.label}</Badge> : null
                })}
                {space.enabledModules.length > 6 ? <Badge tone="muted">+{space.enabledModules.length - 6}</Badge> : null}
              </div>

              <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                <div className="flex items-center gap-2">
                  {!isActive ? (
                    <Button size="sm" variant="secondary" onClick={() => void setActiveSpace(space.id)}>Switch</Button>
                  ) : (
                    <span className="text-[12px] text-[var(--text-muted)]">Current space</span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => openEdit(space)} className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]" aria-label="Edit space"><Pencil size={14} /></button>
                  <button onClick={() => void archive(space)} className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[rgba(212,106,106,0.08)] hover:text-[#E7A0A0]" aria-label="Archive space"><Archive size={14} /></button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="Create space" description="Add a new area to your workspace." width="lg">
        {FormFields}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => void submitCreate()} disabled={saving || !form.name.trim()}>{saving ? 'Creating...' : 'Create space'}</Button>
        </div>
      </Dialog>

      <Dialog open={!!editing} onClose={() => setEditing(null)} title="Edit space" description="Update the space name, icon, and enabled modules." width="lg">
        {FormFields}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
          <Button variant="primary" onClick={() => void submitEdit()} disabled={saving || !form.name.trim()}>{saving ? 'Saving...' : 'Save changes'}</Button>
        </div>
      </Dialog>
    </div>
  )
}
