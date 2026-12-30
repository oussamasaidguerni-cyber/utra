import { useRef, useState } from 'react'
import { Download, Upload, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useAppStore } from '@/stores/app-store'
import { MODULES } from '@/lib/modules'
import type { ModuleId } from '@/types'
import { db } from '@/core/database/db'
import { bootstrapDatabase } from '@/core/database/bootstrap'
import { confirmDialog } from '@/components/ui/ConfirmDialog'

function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function SettingsPage() {
  const settings = useAppStore((s) => s.settings)
  const workspace = useAppStore((s) => s.workspace)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const init = useAppStore((s) => s.init)
  const [workspaceName, setWorkspaceName] = useState(workspace?.name ?? 'Personal Workspace')
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  if (!settings) return null

  async function saveWorkspaceName() {
    if (!workspace) return
    const name = workspaceName.trim() || 'Personal Workspace'
    await db.workspaces.update(workspace.id, { name, updatedAt: new Date().toISOString() })
    await useAppStore.getState().init()
    // init guards if ready; force refresh by reloading state manually
    window.location.reload()
  }

  function toggleModule(moduleId: ModuleId) {
    if (moduleId === 'overview') return
    const enabled = settings!.enabledModules.includes(moduleId)
    const next = enabled ? settings!.enabledModules.filter((m) => m !== moduleId) : [...settings!.enabledModules, moduleId]
    void updateSettings({ enabledModules: next })
  }

  async function exportData() {
    setBusy('export')
    setMessage(null)
    try {
      const data = {
        format: 'utra-backup',
        version: 1,
        exportedAt: new Date().toISOString(),
        tables: {
          workspaces: await db.workspaces.toArray(),
          spaces: await db.spaces.toArray(),
          categories: await db.categories.toArray(),
          tags: await db.tags.toArray(),
          customFieldDefs: await db.customFieldDefs.toArray(),
          tasks: await db.tasks.toArray(),
          projects: await db.projects.toArray(),
          habits: await db.habits.toArray(),
          habitEntries: await db.habitEntries.toArray(),
          objectives: await db.objectives.toArray(),
          milestones: await db.milestones.toArray(),
          journalEntries: await db.journalEntries.toArray(),
          notes: await db.notes.toArray(),
          bookmarks: await db.bookmarks.toArray(),
          financialTransactions: await db.financialTransactions.toArray(),
          budgets: await db.budgets.toArray(),
          activityEvents: await db.activityEvents.toArray(),
          dashboards: await db.dashboards.toArray(),
          settings: await db.settings.toArray(),
        },
      }
      downloadJson(`utra-backup-${new Date().toISOString().slice(0, 10)}.json`, data)
      setMessage('Export completed.')
    } finally {
      setBusy(null)
    }
  }

  async function importData(file: File) {
    const confirmed = await confirmDialog({ title: 'Import backup', description: 'Importing a backup will replace all current UTRA data in this browser. Continue?', confirmLabel: 'Import and replace', tone: 'danger' })
    if (!confirmed) return
    setBusy('import')
    setMessage(null)
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as { format?: string; version?: number; tables?: Record<string, unknown[]> }
      if (parsed.format !== 'utra-backup' || !parsed.tables || typeof parsed.tables !== 'object') {
        throw new Error('Invalid backup file.')
      }
      const t = parsed.tables
      await db.transaction('rw', db.tables, async () => {
        for (const table of db.tables) await table.clear()
        if (Array.isArray(t.workspaces)) await db.workspaces.bulkPut(t.workspaces as any)
        if (Array.isArray(t.spaces)) await db.spaces.bulkPut(t.spaces as any)
        if (Array.isArray(t.categories)) await db.categories.bulkPut(t.categories as any)
        if (Array.isArray(t.tags)) await db.tags.bulkPut(t.tags as any)
        if (Array.isArray(t.customFieldDefs)) await db.customFieldDefs.bulkPut(t.customFieldDefs as any)
        if (Array.isArray(t.tasks)) await db.tasks.bulkPut(t.tasks as any)
        if (Array.isArray(t.projects)) await db.projects.bulkPut(t.projects as any)
        if (Array.isArray(t.habits)) await db.habits.bulkPut(t.habits as any)
        if (Array.isArray(t.habitEntries)) await db.habitEntries.bulkPut(t.habitEntries as any)
        if (Array.isArray(t.objectives)) await db.objectives.bulkPut(t.objectives as any)
        if (Array.isArray(t.milestones)) await db.milestones.bulkPut(t.milestones as any)
        if (Array.isArray(t.journalEntries)) await db.journalEntries.bulkPut(t.journalEntries as any)
        if (Array.isArray(t.notes)) await db.notes.bulkPut(t.notes as any)
        if (Array.isArray(t.bookmarks)) await db.bookmarks.bulkPut(t.bookmarks as any)
        if (Array.isArray(t.financialTransactions)) await db.financialTransactions.bulkPut(t.financialTransactions as any)
        if (Array.isArray(t.budgets)) await db.budgets.bulkPut(t.budgets as any)
        if (Array.isArray(t.activityEvents)) await db.activityEvents.bulkPut(t.activityEvents as any)
        if (Array.isArray(t.dashboards)) await db.dashboards.bulkPut(t.dashboards as any)
        if (Array.isArray(t.settings)) await db.settings.bulkPut(t.settings as any)
      })
      await bootstrapDatabase()
      window.location.reload()
    } catch (err) {
      console.error(err)
      setMessage(err instanceof Error ? err.message : 'Import failed.')
    } finally {
      setBusy(null)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function resetAll() {
    const confirmed = await confirmDialog({ title: 'Reset local data', description: 'This will permanently delete all local UTRA data in this browser. This cannot be undone.', confirmLabel: 'Reset data', tone: 'danger' })
    if (!confirmed) return
    setBusy('reset')
    try {
      await db.transaction('rw', db.tables, async () => {
        for (const table of db.tables) await table.clear()
      })
      await bootstrapDatabase()
      window.location.reload()
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="System"
        title="Settings"
        subtitle="Configure your workspace, modules, and data."
      />

      {message ? <div className="mb-6 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[13px] text-[var(--text-secondary)]">{message}</div> : null}

      <div className="space-y-8 max-w-4xl">
        <section className="border-t border-[var(--border-subtle)] pt-6">
          <h2 className="text-[16px] font-semibold text-[var(--text)]">Workspace</h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">Basic identity for this local workspace.</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end max-w-xl">
            <div className="flex-1">
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Workspace name</label>
              <Input value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} />
            </div>
            <Button variant="secondary" onClick={() => void saveWorkspaceName()}>Save</Button>
          </div>
        </section>

        <section className="border-t border-[var(--border-subtle)] pt-6">
          <h2 className="text-[16px] font-semibold text-[var(--text)]">Appearance Studio</h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">Tune the interface. Changes apply instantly and persist on this device.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 max-w-2xl">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Theme</label>
              <Select value={settings.theme} onChange={(e) => void updateSettings({ theme: e.target.value as 'dark' | 'light' })}>
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Accent</label>
              <Select value={settings.accent ?? 'champagne'} onChange={(e) => void updateSettings({ accent: e.target.value })}>
                <option value="champagne">Champagne</option>
                <option value="sand">Sand</option>
                <option value="sage">Sage</option>
                <option value="slate">Slate</option>
                <option value="rose">Rose</option>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Density</label>
              <Select value={settings.density ?? 'comfortable'} onChange={(e) => void updateSettings({ density: e.target.value as any })}>
                <option value="compact">Compact</option>
                <option value="comfortable">Comfortable</option>
                <option value="spacious">Spacious</option>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Corner radius</label>
              <Select value={settings.radius ?? 'soft'} onChange={(e) => void updateSettings({ radius: e.target.value as any })}>
                <option value="sharp">Sharp</option>
                <option value="soft">Soft</option>
                <option value="rounded">Rounded</option>
              </Select>
            </div>
          </div>
          <div className="mt-4 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4 max-w-2xl">
            <p className="text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">Live preview</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                <p className="text-[13px] font-medium text-[var(--text)]">Surface sample</p>
                <p className="mt-1 text-[12px] text-[var(--text-secondary)]">Typography and spacing respond to your choices.</p>
              </div>
              <button className="h-9 rounded-[var(--radius-md)] bg-[var(--accent)] px-4 text-[13px] font-medium text-[#141515]">Accent action</button>
              <button className="h-9 rounded-[var(--radius-md)] border border-[var(--border)] px-4 text-[13px] text-[var(--text)]">Secondary</button>
            </div>
          </div>
        </section>

        <section className="border-t border-[var(--border-subtle)] pt-6">
          <h2 className="text-[16px] font-semibold text-[var(--text)]">Preferences</h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">Personal defaults used across UTRA.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 max-w-2xl">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Currency</label>
              <Select value={settings.currency} onChange={(e) => void updateSettings({ currency: e.target.value })}>
                {['USD','EUR','GBP','PKR','INR','AED','SAR','CAD','AUD','JPY'].map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Week starts on</label>
              <Select value={String(settings.weekStartsOn)} onChange={(e) => void updateSettings({ weekStartsOn: Number(e.target.value) as 0 | 1 })}>
                <option value="1">Monday</option>
                <option value="0">Sunday</option>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">Reduced motion</label>
              <Select value={settings.reducedMotion} onChange={(e) => void updateSettings({ reducedMotion: e.target.value as any })}>
                <option value="system">System</option>
                <option value="reduce">Reduce</option>
                <option value="full">Full</option>
              </Select>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-4 max-w-2xl">
            <p className="text-[12px] text-[var(--text-muted)]">
              {settings.onboardingDismissed ? 'The getting-started checklist is hidden.' : 'The getting-started checklist is visible on Overview.'}
            </p>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void updateSettings({ onboardingDismissed: !settings.onboardingDismissed })}
            >
              {settings.onboardingDismissed ? 'Show checklist' : 'Hide checklist'}
            </Button>
          </div>
        </section>

        <section className="border-t border-[var(--border-subtle)] pt-6">
          <h2 className="text-[16px] font-semibold text-[var(--text)]">Global modules</h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">Control which modules are visible in navigation. Space-level configuration can further refine availability.</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 max-w-2xl">
            {MODULES.map((m) => {
              const checked = settings.enabledModules.includes(m.id)
              const locked = m.id === 'overview'
              return (
                <label key={m.id} className="flex items-center gap-3 rounded-[6px] border border-[var(--border-subtle)] px-3 py-2.5 text-[13px]">
                  <input type="checkbox" checked={checked} disabled={locked} onChange={() => toggleModule(m.id)} className="h-4 w-4 accent-[#D6D9DE]" />
                  <span className="text-[var(--text)]">{m.label}</span>
                  {m.optional ? <span className="ml-auto text-[11px] text-[var(--text-muted)]">Optional</span> : null}
                </label>
              )
            })}
          </div>
        </section>

        <section className="border-t border-[var(--border-subtle)] pt-6">
          <h2 className="text-[16px] font-semibold text-[var(--text)]">Data</h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">Your data stays in this browser. Export backups regularly.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => void exportData()} disabled={busy !== null}>
              <Download size={15} />
              {busy === 'export' ? 'Exporting...' : 'Export JSON'}
            </Button>
            <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={busy !== null}>
              <Upload size={15} />
              {busy === 'import' ? 'Importing...' : 'Import JSON'}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void importData(file)
              }}
            />
          </div>
          <div className="mt-6 rounded-[8px] border border-[rgba(212,106,106,0.2)] bg-[rgba(212,106,106,0.04)] p-4 max-w-2xl">
            <h3 className="text-[14px] font-medium text-[var(--text)]">Danger zone</h3>
            <p className="mt-1 text-[13px] leading-6 text-[var(--text-secondary)]">Resetting removes all local UTRA data from this browser. Export a backup first if you may need it.</p>
            <div className="mt-4">
              <Button variant="danger" onClick={() => void resetAll()} disabled={busy !== null}>
                <Trash2 size={14} />
                Reset local data
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
