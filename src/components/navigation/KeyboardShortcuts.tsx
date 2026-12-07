import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dialog } from '@/components/ui/Dialog'
import { useAppStore } from '@/stores/app-store'

const GO_ROUTES: Record<string, string> = {
  o: '/',
  t: '/tasks',
  p: '/projects',
  h: '/habits',
  b: '/objectives',
  j: '/journal',
  i: '/insights',
  f: '/finance',
  k: '/knowledge',
  a: '/activity',
  s: '/settings',
}

const GO_LABELS: Array<{ key: string; label: string }> = [
  { key: 'o', label: 'Overview' },
  { key: 't', label: 'Tasks' },
  { key: 'p', label: 'Projects' },
  { key: 'h', label: 'Habits' },
  { key: 'b', label: 'Objectives' },
  { key: 'j', label: 'Journal' },
  { key: 'i', label: 'Insights' },
  { key: 'f', label: 'Finance' },
  { key: 'k', label: 'Knowledge' },
  { key: 'a', label: 'Activity' },
  { key: 's', label: 'Settings' },
]

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT'
}

export function KeyboardShortcuts() {
  const navigate = useNavigate()
  const open = useAppStore((s) => s.shortcutsOpen)
  const setOpen = useAppStore((s) => s.setShortcutsOpen)
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen)
  const pendingGo = useRef(false)
  const pendingTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    function clearPending() {
      pendingGo.current = false
      if (pendingTimer.current) {
        window.clearTimeout(pendingTimer.current)
        pendingTimer.current = undefined
      }
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      if (isTypingTarget(e.target)) return
      if (document.querySelector('dialog[open]')) return

      const key = e.key.toLowerCase()

      if (pendingGo.current) {
        clearPending()
        const route = GO_ROUTES[key]
        if (route) {
          e.preventDefault()
          navigate(route)
        }
        return
      }

      if (key === 'g') {
        pendingGo.current = true
        pendingTimer.current = window.setTimeout(clearPending, 1400)
        return
      }

      if (key === '?') {
        e.preventDefault()
        setOpen(true)
        return
      }

      if (key === '/') {
        e.preventDefault()
        setCommandPaletteOpen(true)
        return
      }

      if (key === 'n') {
        e.preventDefault()
        navigate('/tasks?new=1')
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      clearPending()
    }
  }, [navigate, setCommandPaletteOpen, setOpen])

  return (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      title="Keyboard shortcuts"
      description="Move through UTRA without leaving the keyboard."
      width="md"
    >
      <div className="space-y-6">
        <section>
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">Global</h3>
          <dl className="mt-3 space-y-2">
            <ShortcutRow keys={['Ctrl', 'K']} label="Open command palette" />
            <ShortcutRow keys={['/']} label="Open command palette" />
            <ShortcutRow keys={['N']} label="Create a task" />
            <ShortcutRow keys={['?']} label="Show this shortcut reference" />
            <ShortcutRow keys={['Esc']} label="Close the current dialog" />
          </dl>
        </section>

        <section>
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">Go to</h3>
          <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">Press G, then the second key.</p>
          <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {GO_LABELS.map((item) => (
              <ShortcutRow key={item.key} keys={['G', item.key.toUpperCase()]} label={item.label} />
            ))}
          </dl>
        </section>
      </div>
    </Dialog>
  )
}

function ShortcutRow({ keys, label }: { keys: string[]; label: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-[13px] text-[var(--text-secondary)]">{label}</dt>
      <dd className="flex shrink-0 items-center gap-1">
        {keys.map((key) => (
          <kbd
            key={key}
            className="rounded-[4px] border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]"
          >
            {key}
          </kbd>
        ))}
      </dd>
    </div>
  )
}
