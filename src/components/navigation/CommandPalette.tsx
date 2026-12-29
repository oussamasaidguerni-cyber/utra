import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, CornerDownLeft } from 'lucide-react'
import { Dialog } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { MODULES } from '@/lib/modules'
import { useAppStore } from '@/stores/app-store'
import { Icon } from '@/components/ui/Icon'
import { searchWorkspace } from '@/core/search'

type Result = { id: string; label: string; hint: string; icon: string; action: () => void; shortcut?: string; keywords?: string }

const RECENT_KEY = 'utra.commandPalette.recent'
function loadRecent(): string[] {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') } catch { return [] }
}
function pushRecent(id: string) {
  const next = [id, ...loadRecent().filter((x) => x !== id)].slice(0, 8)
  localStorage.setItem(RECENT_KEY, JSON.stringify(next))
}

export function CommandPalette() {
  const open = useAppStore((s) => s.commandPaletteOpen)
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen)
  const setShortcutsOpen = useAppStore((s) => s.setShortcutsOpen)
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Result[]>([])
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(!useAppStore.getState().commandPaletteOpen)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setOpen])

  useEffect(() => { if (!open) { setQ(''); setResults([]); setActive(0) } }, [open])

  const navItems = useMemo<Result[]>(() => [
    ...MODULES.map((m) => ({ id: `m-${m.id}`, label: m.label, hint: 'Navigation', icon: m.icon, action: () => navigate(m.route), keywords: m.route })),
    { id: 'sys-search', label: 'Search', hint: 'Navigation', icon: 'Search', action: () => navigate('/search'), shortcut: '/' },
    { id: 'sys-activity', label: 'Activity', hint: 'Navigation', icon: 'History', action: () => navigate('/activity') },
    { id: 'sys-spaces', label: 'Spaces', hint: 'Navigation', icon: 'Boxes', action: () => navigate('/spaces') },
    { id: 'sys-settings', label: 'Settings', hint: 'Navigation', icon: 'Settings2', action: () => navigate('/settings') },
  ], [navigate])

  const createItems = useMemo<Result[]>(() => [
    { id: 'new-task', label: 'New task', hint: 'Create', icon: 'Plus', action: () => navigate('/tasks?new=1'), shortcut: 'N' },
    { id: 'new-project', label: 'New project', hint: 'Create', icon: 'FolderPlus', action: () => navigate('/projects?new=1') },
    { id: 'new-habit', label: 'New habit', hint: 'Create', icon: 'Flame', action: () => navigate('/habits?new=1') },
    { id: 'new-objective', label: 'New objective', hint: 'Create', icon: 'Target', action: () => navigate('/objectives?new=1') },
    { id: 'new-journal', label: 'New journal entry', hint: 'Create', icon: 'PenLine', action: () => navigate('/journal?new=1') },
    { id: 'new-note', label: 'New note', hint: 'Create', icon: 'StickyNote', action: () => navigate('/knowledge?new=1') },
    { id: 'new-tx', label: 'New transaction', hint: 'Create', icon: 'Wallet', action: () => navigate('/finance?new=1') },
  ], [navigate])

  const systemItems = useMemo<Result[]>(() => [
    { id: 'sys-shortcuts', label: 'Keyboard shortcuts', hint: 'System', icon: 'Keyboard', action: () => { setOpen(false); setShortcutsOpen(true) }, shortcut: '?' },
    { id: 'sys-toggle-theme', label: 'Toggle theme (light/dark)', hint: 'System', icon: 'SunMoon', action: () => {
      const store = useAppStore.getState()
      const next = store.settings?.theme === 'dark' ? 'light' : 'dark'
      void store.updateSettings({ theme: next as any })
    } },
  ], [setOpen, setShortcutsOpen])

  useEffect(() => {
    const query = q.trim()
    if (!query) { setResults([]); return }
    let cancelled = false
    async function run() {
      const r = await searchWorkspace(query, 5)
      if (cancelled) return
      const found: Result[] = [
        ...r.tasks.map((t) => ({ id: `task-${t.id}`, label: t.title, hint: 'Task', icon: 'CheckSquare2', action: () => navigate(`/tasks/${t.id}`) })),
        ...r.projects.map((p) => ({ id: `project-${p.id}`, label: p.name, hint: 'Project', icon: 'FolderKanban', action: () => navigate(`/projects/${p.id}`) })),
        ...r.habits.map((h) => ({ id: `habit-${h.id}`, label: h.name, hint: 'Habit', icon: 'Flame', action: () => navigate(`/habits?habit=${h.id}`) })),
        ...r.objectives.map((o) => ({ id: `obj-${o.id}`, label: o.title, hint: 'Objective', icon: 'Target', action: () => navigate(`/objectives/${o.id}`) })),
        ...r.journal.map((j) => ({ id: `journal-${j.id}`, label: j.title || j.date, hint: 'Journal', icon: 'BookOpen', action: () => navigate(`/journal/${j.id}`) })),
        ...r.notes.map((n) => ({ id: `note-${n.id}`, label: n.title, hint: 'Note', icon: 'Library', action: () => navigate(`/knowledge/${n.id}`) })),
        ...r.bookmarks.map((b) => ({ id: `bm-${b.id}`, label: b.title, hint: 'Bookmark', icon: 'Bookmark', action: () => navigate(`/knowledge?bookmark=${b.id}`) })),
      ]
      setResults(found)
    }
    void run()
    return () => { cancelled = true }
  }, [q, navigate])

  const groups = useMemo(() => {
    const query = q.trim().toLowerCase()
    const filter = (items: Result[]) => query ? items.filter((i) => `${i.label} ${i.hint} ${i.keywords ?? ''}`.toLowerCase().includes(query)) : items
    const recentIds = loadRecent()
    const all = [...navItems, ...createItems, ...systemItems]
    const recent = recentIds.map((id) => all.find((i) => i.id === id)).filter(Boolean) as Result[]
    const out: Array<{ label: string; items: Result[] }> = []
    if (!query && recent.length) out.push({ label: 'Recent', items: recent.slice(0, 5) })
    const nav = filter(navItems)
    const create = filter(createItems)
    const sys = filter(systemItems)
    if (nav.length) out.push({ label: 'Navigation', items: nav })
    if (create.length) out.push({ label: 'Create', items: create })
    if (results.length) out.push({ label: 'Results', items: results })
    if (sys.length) out.push({ label: 'System', items: sys })
    return out
  }, [q, navItems, createItems, systemItems, results])

  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups])
  useEffect(() => { setActive(0) }, [q, open])
  useEffect(() => { setActive((i) => Math.min(i, Math.max(0, flat.length - 1))) }, [flat.length])
  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-index="${active}"]`) as HTMLElement | null
    el?.scrollIntoView({ block: 'nearest' })
  }, [active])

  function runItem(item: Result) {
    pushRecent(item.id)
    item.action()
    setOpen(false)
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, Math.max(0, flat.length - 1))) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); const item = flat[active]; if (item) runItem(item) }
    else if (e.key === 'Escape') { setOpen(false) }
  }

  let cursor = -1
  return (
    <Dialog open={open} onClose={() => setOpen(false)} title="Command palette" description="Jump anywhere, create anything, or search your workspace.">
      <div className="space-y-3" onKeyDown={onKeyDown}>
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search or jump to..." className="pl-9" autoFocus />
        </div>
        <div ref={listRef} className="max-h-[420px] overflow-y-auto pr-1">
          {flat.length === 0 ? (
            <div className="px-2 py-10 text-center">
              <p className="text-[14px] text-[var(--text)]">No results</p>
              <p className="mt-1 text-[12px] text-[var(--text-muted)]">Try a different search, or create something new.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {groups.map((group) => (
                <div key={group.label}>
                  <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">{group.label}</p>
                  <ul className="space-y-0.5">
                    {group.items.map((item) => {
                      cursor += 1
                      const idx = cursor
                      const isActive = idx === active
                      return (
                        <li key={item.id} data-index={idx}>
                          <button
                            onMouseEnter={() => setActive(idx)}
                            onClick={() => runItem(item)}
                            className={`flex w-full items-center gap-3 rounded-[8px] px-3 py-2.5 text-left transition-colors ${isActive ? 'bg-[var(--surface-hover)]' : 'hover:bg-[rgba(255,255,255,0.03)]'}`}
                          >
                            <Icon name={item.icon} size={15} className="text-[var(--text-muted)] shrink-0" />
                            <span className="flex-1 min-w-0 truncate text-[13px] text-[var(--text)]">{item.label}</span>
                            {item.shortcut ? <span className="hidden sm:inline-flex rounded border border-[var(--border-subtle)] bg-[rgba(255,255,255,0.02)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">{item.shortcut}</span> : null}
                            <span className="text-[11px] text-[var(--text-muted)] shrink-0">{item.hint}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-muted)]">
          <span className="flex items-center gap-2"><span className="inline-flex items-center gap-1"><CornerDownLeft size={11} />Open</span><span>↑↓ Navigate</span></span>
          <span>Esc Close</span>
        </div>
      </div>
    </Dialog>
  )
}
