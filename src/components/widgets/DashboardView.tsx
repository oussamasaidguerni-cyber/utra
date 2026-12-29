import { useEffect, useMemo, useState } from 'react'
import { Plus, X, ChevronUp, ChevronDown, SlidersHorizontal, RotateCcw, GripVertical, Copy, Pencil, Trash2, Eye, EyeOff, Settings2, LayoutGrid } from 'lucide-react'
import { useAppStore } from '@/stores/app-store'
import { dashboardsRepository } from '@/core/repositories/dashboards'
import { getWidgetDef, listWidgetDefs } from './registry'
import { ensureDefaultWidgetsRegistered } from './registerDefaultWidgets'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { confirmDialog } from '@/components/ui/ConfirmDialog'
import { cn } from '@/lib/cn'
import { createId } from '@/lib/id'
import type { WidgetInstance, Dashboard } from '@/types'

ensureDefaultWidgetsRegistered()

function normalizeWidgets(widgets: WidgetInstance[]): WidgetInstance[] {
  return widgets.map((w, i) => ({
    ...w,
    layout: { x: w.layout?.x ?? 0, y: w.layout?.y ?? i, w: w.layout?.w ?? 4, h: w.layout?.h ?? 4 },
    settings: w.settings ?? {},
  }))
}

const DEFAULT_WIDGETS = (): WidgetInstance[] => [
  { id: createId(), widgetType: 'welcome', title: 'Welcome', settings: {}, layout: { x: 0, y: 0, w: 12, h: 4 } },
  { id: createId(), widgetType: 'weekly-overview', title: 'Weekly overview', settings: {}, layout: { x: 0, y: 1, w: 6, h: 5 } },
  { id: createId(), widgetType: 'quick-capture', title: 'Quick capture', settings: {}, layout: { x: 6, y: 1, w: 6, h: 5 } },
  { id: createId(), widgetType: 'priorities', title: 'Priorities', settings: {}, layout: { x: 0, y: 2, w: 6, h: 5 } },
  { id: createId(), widgetType: 'deadlines', title: 'Deadlines', settings: { days: 14 }, layout: { x: 6, y: 2, w: 6, h: 5 } },
  { id: createId(), widgetType: 'habits-snapshot', title: 'Habits', settings: {}, layout: { x: 0, y: 3, w: 4, h: 5 } },
  { id: createId(), widgetType: 'projects-snapshot', title: 'Active projects', settings: {}, layout: { x: 4, y: 3, w: 4, h: 5 } },
  { id: createId(), widgetType: 'activity-summary', title: 'Activity', settings: {}, layout: { x: 8, y: 3, w: 4, h: 5 } },
]

function sizeLabel(w: number, h: number) {
  if (w <= 4 && h <= 4) return 'S'
  if (w >= 8 || h >= 6) return 'L'
  return 'M'
}

export function DashboardView() {
  const dashboard = useAppStore((s) => s.activeDashboard)
  const workspace = useAppStore((s) => s.workspace)
  const refreshDashboard = useAppStore((s) => s.refreshDashboard)
  const setActiveDashboard = useAppStore((s) => s.setActiveDashboard)
  const [editing, setEditing] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [manageOpen, setManageOpen] = useState(false)
  const [dashboards, setDashboards] = useState<Dashboard[]>([])
  const [newName, setNewName] = useState('')
  const [dragId, setDragId] = useState<string | null>(null)
  const [renameTarget, setRenameTarget] = useState<Dashboard | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [configTarget, setConfigTarget] = useState<WidgetInstance | null>(null)
  const [configValues, setConfigValues] = useState<Record<string, unknown>>({})

  const widgets = useMemo(() => normalizeWidgets(dashboard?.widgets ?? []), [dashboard?.widgets])
  const defs = listWidgetDefs()

  async function loadDashboards() {
    if (!workspace) return
    const list = await dashboardsRepository.listByWorkspace(workspace.id)
    setDashboards(list.sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.createdAt.localeCompare(b.createdAt)))
  }

  useEffect(() => { void loadDashboards() }, [workspace?.id, dashboard?.id])

  async function save(next: WidgetInstance[]) {
    if (!dashboard) return
    await dashboardsRepository.updateWidgets(dashboard.id, next)
    await refreshDashboard()
  }

  async function removeWidget(id: string) {
    await save(widgets.filter((w) => w.id !== id))
  }

  async function move(id: string, dir: -1 | 1) {
    const idx = widgets.findIndex((w) => w.id === id)
    if (idx < 0) return
    const nextIdx = idx + dir
    if (nextIdx < 0 || nextIdx >= widgets.length) return
    const next = [...widgets]
    const [item] = next.splice(idx, 1)
    next.splice(nextIdx, 0, item)
    await save(next)
  }

  async function reorder(draggedId: string, targetId: string) {
    if (draggedId === targetId) return
    const from = widgets.findIndex((w) => w.id === draggedId)
    const to = widgets.findIndex((w) => w.id === targetId)
    if (from < 0 || to < 0) return
    const next = [...widgets]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    await save(next)
  }

  async function setSize(id: string, size: { w: number; h: number }) {
    await save(widgets.map((item) => item.id === id ? { ...item, layout: { ...item.layout, w: size.w, h: size.h } } : item))
  }

  async function toggleHidden(id: string) {
    await save(widgets.map((item) => item.id === id ? { ...item, settings: { ...(item.settings ?? {}), hidden: !item.settings?.hidden } } : item))
  }

  async function addWidget(type: string) {
    const def = getWidgetDef(type)
    if (!def || !dashboard) return
    const instance: WidgetInstance = {
      id: createId(),
      widgetType: type,
      title: def.name,
      settings: { ...(def.defaultSettings ?? {}) },
      layout: { x: 0, y: widgets.length, w: def.defaultSize.w, h: def.defaultSize.h },
    }
    await save([...widgets, instance])
    setAddOpen(false)
  }

  async function resetDefault() {
    if (!dashboard) return
    const ok = await confirmDialog({ title: 'Reset to default layout', description: 'Reset this dashboard to the default widget layout? Your other dashboards will not be affected.', confirmLabel: 'Reset layout', tone: 'danger' })
    if (!ok) return
    await save(DEFAULT_WIDGETS())
  }

  async function createDashboard() {
    if (!workspace || !newName.trim()) return
    const created = await dashboardsRepository.create({ workspaceId: workspace.id, name: newName, widgets: DEFAULT_WIDGETS() })
    setNewName('')
    await loadDashboards()
    await setActiveDashboard(created.id)
  }

  async function renameDashboard(d: Dashboard) { setRenameTarget(d); setRenameValue(d.name) }

  async function submitRename() {
    if (!renameTarget) return
    const name = renameValue.trim()
    if (!name || name === renameTarget.name) { setRenameTarget(null); return }
    await dashboardsRepository.update(renameTarget.id, { name })
    setRenameTarget(null); await loadDashboards(); await refreshDashboard()
  }

  function openConfig(widget: WidgetInstance) {
    const def = getWidgetDef(widget.widgetType)
    const values: Record<string, unknown> = {}
    for (const field of def?.configSchema ?? []) values[field.key] = widget.settings?.[field.key] ?? field.default
    setConfigTarget(widget); setConfigValues(values)
  }

  async function submitConfig() {
    if (!configTarget) return
    await save(widgets.map((item) => item.id === configTarget.id ? { ...item, settings: { ...(item.settings ?? {}), ...configValues } } : item))
    setConfigTarget(null)
  }

  async function duplicateDashboard(d: Dashboard) {
    const copy = await dashboardsRepository.duplicate(d.id)
    await loadDashboards(); await setActiveDashboard(copy.id)
  }

  async function deleteDashboard(d: Dashboard) {
    if (dashboards.length <= 1) return
    const ok = await confirmDialog({ title: 'Delete dashboard', description: `Delete "${d.name}"? This cannot be undone.`, confirmLabel: 'Delete', tone: 'danger' })
    if (!ok) return
    await dashboardsRepository.remove(d.id)
    const remaining = dashboards.filter((x) => x.id !== d.id)
    await loadDashboards()
    if (dashboard?.id === d.id && remaining[0]) await setActiveDashboard(remaining[0].id)
    else await refreshDashboard()
  }

  if (!dashboard) {
    return <div className="rounded-[10px] border border-dashed border-[var(--border)] p-8 text-[14px] text-[var(--text-secondary)]">No dashboard found.</div>
  }

  const visibleWidgets = editing ? widgets : widgets.filter((w) => !w.settings?.hidden)
  const galleryByCategory = defs.reduce<Record<string, typeof defs>>((acc, def) => {
    const k = def.category || 'other'
    ;(acc[k] ??= []).push(def)
    return acc
  }, {})

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-[220px]">
            <Select value={dashboard.id} onChange={(e) => void setActiveDashboard(e.target.value)}>
              {dashboards.map((d) => <option key={d.id} value={d.id}>{d.name}{d.isDefault ? ' (default)' : ''}</option>)}
            </Select>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setManageOpen(true)}>Manage dashboards</Button>
          <p className="text-[12px] text-[var(--text-muted)]">{editing ? 'Edit layout: drag to reorder, resize, hide, or configure.' : 'Your personal command center.'}</p>
        </div>
        <div className="flex items-center gap-2">
          {editing && (
            <>
              <Button variant="ghost" size="sm" onClick={() => void resetDefault()}><RotateCcw size={14} />Reset to default</Button>
              <Button variant="secondary" size="sm" onClick={() => setAddOpen(true)}><Plus size={14} />Add widget</Button>
            </>
          )}
          <Button variant={editing ? 'primary' : 'secondary'} size="sm" onClick={() => setEditing((v) => !v)}><SlidersHorizontal size={14} />{editing ? 'Done' : 'Edit layout'}</Button>
        </div>
      </div>

      {editing && (
        <div className="mb-4 flex items-center gap-2 rounded-[10px] border border-[rgba(201,184,155,0.18)] bg-[rgba(201,184,155,0.06)] px-3 py-2 text-[12px] text-[var(--text-secondary)]">
          <LayoutGrid size={14} className="text-[var(--champagne)]" />
          <span>Layout editing is on. Changes are saved automatically.</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:auto-rows-[72px] transition-[gap] duration-200">
        {visibleWidgets.map((widget, index) => {
          const def = getWidgetDef(widget.widgetType)
          if (!def) {
            return <div key={widget.id} className="rounded-[10px] border border-dashed border-[var(--border)] p-4 text-[13px] text-[var(--text-muted)] md:col-span-4" style={{ gridRow: 'span 3' }}>Unknown widget: {widget.widgetType}</div>
          }
          const Comp = def.component
          const span = Math.min(12, Math.max(3, widget.layout.w || def.defaultSize.w))
          const rows = Math.max(2, widget.layout.h || def.defaultSize.h)
          const presets = def.supportedSizes ?? [
            { w: 4, h: 4, label: 'Small' },
            { w: 6, h: 5, label: 'Medium' },
            { w: 12, h: 5, label: 'Large' },
          ]
          return (
            <div key={widget.id} className="min-w-0 md:min-h-0 transition-all duration-200 ease-out" style={{ gridColumn: `span ${span}`, gridRow: `span ${rows}` }}
              draggable={editing}
              onDragStart={() => setDragId(widget.id)}
              onDragOver={(e) => { if (editing) e.preventDefault() }}
              onDrop={(e) => { e.preventDefault(); if (dragId) void reorder(dragId, widget.id); setDragId(null) }}
              onDragEnd={() => setDragId(null)}>
              <div className={cn('relative h-full rounded-[10px] transition-all duration-200', editing && 'ring-1 ring-[var(--border)]', dragId === widget.id && 'opacity-50 scale-[0.995]')}>
                {editing && (
                  <div className="absolute top-2 right-2 z-10 flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-1 rounded-[8px] border border-[var(--border)] bg-[rgba(16,17,18,0.94)] p-1 shadow-[var(--shadow-sm)] backdrop-blur-sm">
                    <span className="inline-flex h-7 w-7 items-center justify-center text-[var(--text-muted)] cursor-grab active:cursor-grabbing" title="Drag to reorder"><GripVertical size={14} /></span>
                    <button onClick={() => void move(widget.id, -1)} disabled={index === 0} className="h-7 w-7 inline-flex items-center justify-center rounded-[4px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)] disabled:opacity-30" title="Move up"><ChevronUp size={14} /></button>
                    <button onClick={() => void move(widget.id, 1)} disabled={index === visibleWidgets.length - 1} className="h-7 w-7 inline-flex items-center justify-center rounded-[4px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)] disabled:opacity-30" title="Move down"><ChevronDown size={14} /></button>
                    <span className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]" />
                    {presets.slice(0, 3).map((p) => {
                      const active = p.w === span && p.h === rows
                      const label = p.label === 'Small' ? 'S' : p.label === 'Medium' ? 'M' : p.label === 'Large' ? 'L' : sizeLabel(p.w, p.h)
                      return (
                        <button key={p.label} onClick={() => void setSize(widget.id, { w: p.w, h: p.h })} className={cn('h-7 min-w-7 px-1.5 inline-flex items-center justify-center rounded-[4px] text-[10px] font-medium transition-colors', active ? 'bg-[rgba(201,184,155,0.14)] text-[var(--champagne)]' : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]')} title={`${p.label} (${p.w}x${p.h})`}>{label}</button>
                      )
                    })}
                    {(def.configSchema ?? []).length > 0 ? <button onClick={() => openConfig(widget)} className="h-7 w-7 inline-flex items-center justify-center rounded-[4px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]" title="Configure widget"><Settings2 size={14} /></button> : null}
                    <button onClick={() => void toggleHidden(widget.id)} className="h-7 w-7 inline-flex items-center justify-center rounded-[4px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]" title={widget.settings?.hidden ? 'Show' : 'Hide'}>{widget.settings?.hidden ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                    <button onClick={() => void removeWidget(widget.id)} className="h-7 w-7 inline-flex items-center justify-center rounded-[4px] text-[var(--text-muted)] hover:bg-[rgba(199,127,127,0.10)] hover:text-[#D89A9A]" title="Remove"><X size={14} /></button>
                  </div>
                )}
                {Boolean(widget.settings?.hidden) && editing && <div className="absolute top-2 left-2 z-10 rounded bg-[rgba(0,0,0,0.45)] px-2 py-1 text-[10px] text-[var(--text-muted)]">Hidden</div>}
                <div className={cn('h-full', editing && 'pointer-events-none select-none')}>
                  <Comp widget={widget} onChangeSettings={async (settings) => { await save(widgets.map((item) => (item.id === widget.id ? { ...item, settings } : item))) }} />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} title="Widget gallery" description="Add widgets to build a dashboard that fits how you work." width="lg">
        <div className="space-y-5 max-h-[60vh] overflow-y-auto pr-1">
          {Object.entries(galleryByCategory).map(([category, items]) => (
            <div key={category}>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">{category}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {items.map((def) => (
                  <button key={def.type} onClick={() => void addWidget(def.type)} className="group flex flex-col items-start rounded-[10px] border border-[var(--border)] bg-[rgba(255,255,255,0.01)] p-4 text-left hover:bg-[var(--surface-hover)] hover:border-[rgba(201,184,155,0.2)] transition-all duration-150">
                    <span className="text-[13px] font-medium text-[var(--text)]">{def.name}</span>
                    <span className="mt-1 text-[12px] leading-5 text-[var(--text-secondary)]">{def.description}</span>
                    <span className="mt-3 flex flex-wrap items-center gap-2 text-[10px] text-[var(--text-muted)]">
                      <span className="uppercase tracking-[0.08em]">{def.defaultSize.w}×{def.defaultSize.h}</span>
                      {(def.dependencies ?? []).length > 0 ? <span>· needs {def.dependencies?.join(', ')}</span> : null}
                      {(def.configSchema ?? []).length > 0 ? <span>· configurable</span> : null}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Dialog>

      <Dialog open={manageOpen} onClose={() => setManageOpen(false)} title="Dashboards" description="Create, switch, duplicate, rename, or delete dashboards.">
        <div className="space-y-4">
          <div className="flex gap-2">
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New dashboard name" />
            <Button variant="secondary" onClick={() => void createDashboard()} disabled={!newName.trim()}>Create</Button>
          </div>
          <div className="space-y-2">
            {dashboards.map((d) => (
              <div key={d.id} className="flex items-center justify-between gap-3 rounded-[8px] border border-[var(--border-subtle)] px-3 py-2">
                <div className="min-w-0">
                  <p className="text-[13px] text-[var(--text)] truncate">{d.name} {d.isDefault ? <span className="text-[var(--text-muted)]">(default)</span> : null}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{d.widgets.length} widgets</p>
                </div>
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" onClick={() => void setActiveDashboard(d.id)}>Open</Button>
                  <button onClick={() => void duplicateDashboard(d)} className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)]" title="Duplicate"><Copy size={14} /></button>
                  <button onClick={() => void renameDashboard(d)} className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)]" title="Rename"><Pencil size={14} /></button>
                  <button onClick={() => void deleteDashboard(d)} disabled={dashboards.length <= 1} className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[rgba(199,127,127,0.08)] hover:text-[#D89A9A] disabled:opacity-30" title="Delete"><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Dialog>

      <Dialog open={Boolean(renameTarget)} onClose={() => setRenameTarget(null)} title="Rename dashboard" description="Choose a clear name for this dashboard.">
        <Input value={renameValue} onChange={(e) => setRenameValue(e.target.value)} autoFocus onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void submitRename() } }} />
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setRenameTarget(null)}>Cancel</Button>
          <Button variant="primary" onClick={() => void submitRename()} disabled={!renameValue.trim()}>Save name</Button>
        </div>
      </Dialog>

      <Dialog open={Boolean(configTarget)} onClose={() => setConfigTarget(null)} title="Configure widget" description={configTarget ? getWidgetDef(configTarget.widgetType)?.name : undefined}>
        <div className="space-y-4">
          {(configTarget ? getWidgetDef(configTarget.widgetType)?.configSchema ?? [] : []).map((field) => (
            <div key={field.key}>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">{field.label}</label>
              {field.type === 'number' ? (
                <Input type="number" min={field.min} max={field.max} value={String(configValues[field.key] ?? field.default ?? '')} onChange={(e) => { const parsed = Number(e.target.value); setConfigValues((current) => ({ ...current, [field.key]: Number.isFinite(parsed) ? parsed : field.default })) }} />
              ) : field.type === 'select' ? (
                <Select value={String(configValues[field.key] ?? field.default ?? '')} onChange={(e) => setConfigValues((current) => ({ ...current, [field.key]: e.target.value }))}>
                  {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </Select>
              ) : field.type === 'boolean' ? (
                <label className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
                  <input type="checkbox" checked={Boolean(configValues[field.key] ?? field.default)} onChange={(e) => setConfigValues((current) => ({ ...current, [field.key]: e.target.checked }))} className="accent-[#C9B89B]" />
                  Enabled
                </label>
              ) : (
                <Input value={String(configValues[field.key] ?? field.default ?? '')} placeholder={field.placeholder} onChange={(e) => setConfigValues((current) => ({ ...current, [field.key]: e.target.value }))} />
              )}
              {field.help ? <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">{field.help}</p> : null}
            </div>
          ))}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfigTarget(null)}>Cancel</Button>
          <Button variant="primary" onClick={() => void submitConfig()}>Save settings</Button>
        </div>
      </Dialog>
    </div>
  )
}
