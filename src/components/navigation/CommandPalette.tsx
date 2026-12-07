import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { Dialog } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { MODULES } from '@/lib/modules'
import { useAppStore } from '@/stores/app-store'
import { Icon } from '@/components/ui/Icon'
import { searchWorkspace } from '@/core/search'

type Result = { id: string; label: string; hint: string; icon: string; action: () => void }

export function CommandPalette() {
  const open = useAppStore((s) => s.commandPaletteOpen)
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen)
  const setShortcutsOpen = useAppStore((s) => s.setShortcutsOpen)
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Result[]>([])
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

  useEffect(() => { if (!open) { setQ(''); setResults([]) } }, [open])

  const baseItems = useMemo<Result[]>(() => [
    ...MODULES.map((m) => ({ id: `m-${m.id}`, label: m.label, hint: 'Module', icon: m.icon, action: () => navigate(m.route) })),
    { id: 'new-task', label: 'New task', hint: 'Create', icon: 'Plus', action: () => navigate('/tasks?new=1') },
    { id: 'new-project', label: 'New project', hint: 'Create', icon: 'FolderPlus', action: () => navigate('/projects?new=1') },
    { id: 'new-habit', label: 'New habit', hint: 'Create', icon: 'Flame', action: () => navigate('/habits?new=1') },
    { id: 'new-objective', label: 'New objective', hint: 'Create', icon: 'Target', action: () => navigate('/objectives?new=1') },
    { id: 'new-journal', label: 'New journal entry', hint: 'Create', icon: 'PenLine', action: () => navigate('/journal?new=1') },
    { id: 'new-note', label: 'New note', hint: 'Create', icon: 'StickyNote', action: () => navigate('/knowledge?new=1') },
    { id: 'new-tx', label: 'New transaction', hint: 'Create', icon: 'Wallet', action: () => navigate('/finance?new=1') },
    { id: 'sys-search', label: 'Search', hint: 'System', icon: 'Search', action: () => navigate('/search') },
    { id: 'sys-activity', label: 'Activity', hint: 'System', icon: 'History', action: () => navigate('/activity') },
    { id: 'sys-spaces', label: 'Spaces', hint: 'System', icon: 'Boxes', action: () => navigate('/spaces') },
    { id: 'sys-settings', label: 'Settings', hint: 'System', icon: 'Settings2', action: () => navigate('/settings') },
    { id: 'sys-shortcuts', label: 'Keyboard shortcuts', hint: 'System', icon: 'Keyboard', action: () => { setOpen(false); setShortcutsOpen(true) } },
  ], [navigate, setOpen, setShortcutsOpen])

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

  const items = useMemo(() => {
    const query = q.trim().toLowerCase()
    const nav = query ? baseItems.filter((i) => i.label.toLowerCase().includes(query) || i.hint.toLowerCase().includes(query)) : baseItems
    return [...nav, ...results]
  }, [q, baseItems, results])

  return (
    <Dialog open={open} onClose={() => setOpen(false)} title="Command palette" description="Search across tasks, projects, habits, objectives, journal, and notes.">
      <div className="space-y-3">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search or jump to..." className="pl-9" autoFocus />
        </div>
        <div className="max-h-[360px] overflow-y-auto">
          {items.length === 0 ? (
            <p className="px-2 py-6 text-[13px] text-[var(--text-muted)]">No results.</p>
          ) : (
            <ul className="space-y-1">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    onClick={() => { item.action(); setOpen(false) }}
                    className="flex w-full items-center gap-3 rounded-[6px] px-3 py-2.5 text-left hover:bg-[var(--surface-hover)]"
                  >
                    <Icon name={item.icon} size={15} className="text-[var(--text-muted)]" />
                    <span className="flex-1 min-w-0 truncate text-[13px] text-[var(--text)]">{item.label}</span>
                    <span className="text-[11px] text-[var(--text-muted)] shrink-0">{item.hint}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Dialog>
  )
}
