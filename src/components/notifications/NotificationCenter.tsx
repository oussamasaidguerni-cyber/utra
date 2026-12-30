import { useEffect, useMemo, useState } from 'react'
import { Bell, CheckCheck, X, Circle, CheckCircle2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useNotificationStore } from '@/stores/notification-store'
import { useAppStore } from '@/stores/app-store'
import { db } from '@/core/database/db'
import { cn } from '@/lib/cn'
import { todayISO } from '@/lib/date'

function groupLabel(dateStr: string) {
  const d = dateStr.slice(0, 10)
  const today = todayISO()
  if (d === today) return 'Today'
  const y = new Date(); y.setDate(y.getDate() - 1)
  const yIso = y.toISOString().slice(0, 10)
  if (d === yIso) return 'Yesterday'
  return 'Earlier'
}

export function NotificationCenter() {
  const open = useNotificationStore((s) => s.open)
  const setOpen = useNotificationStore((s) => s.setOpen)
  const items = useNotificationStore((s) => s.items)
  const markRead = useNotificationStore((s) => s.markRead)
  const markUnread = useNotificationStore((s) => s.markUnread)
  const markAllRead = useNotificationStore((s) => s.markAllRead)
  const dismiss = useNotificationStore((s) => s.dismiss)
  const syncFromActivity = useNotificationStore((s) => s.syncFromActivity)
  const spaceId = useAppStore((s) => s.settings?.activeSpaceId)
  const [tab, setTab] = useState<'all' | 'unread' | 'system'>('all')

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!spaceId) return
      const events = (await db.activityEvents.where('spaceId').equals(spaceId).toArray()).sort((a,b) => b.createdAt.localeCompare(a.createdAt))
      if (!cancelled) syncFromActivity(events as any)
    }
    void load()
    return () => { cancelled = true }
  }, [spaceId, syncFromActivity, open])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setOpen])

  const unreadCount = items.filter((n) => !n.read).length
  const filtered = useMemo(() => items.filter((n) => {
    if (tab === 'unread') return !n.read
    if (tab === 'system') return n.kind === 'system'
    return true
  }), [items, tab])

  const groups = useMemo(() => {
    const out: Array<{ label: string; items: typeof filtered }> = []
    for (const n of filtered) {
      const label = groupLabel(n.createdAt)
      const g = out.find((x) => x.label === label)
      if (g) g.items.push(n); else out.push({ label, items: [n] })
    }
    return out
  }, [filtered])

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="relative inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]" aria-label="Notifications" aria-expanded={open}>
        <Bell size={18} />
        {unreadCount > 0 && <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[9px] font-semibold text-[#141515]">{Math.min(9, unreadCount)}</span>}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="fixed right-3 top-[calc(56px+env(safe-area-inset-top)+8px)] z-50 w-[min(380px,calc(100vw-1.5rem))] rounded-[14px] border border-[var(--border)] bg-[rgba(23,25,27,0.96)] shadow-[var(--shadow-lg)] backdrop-blur-xl animate-[fadeSlideUp_.16s_ease-out] md:absolute md:right-0 md:top-[calc(100%+8px)] md:w-[380px]">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
              <div>
                <p className="text-[14px] font-medium text-[var(--text)]">Notifications</p>
                <p className="text-[11px] text-[var(--text-muted)]">{unreadCount} unread</p>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => markAllRead(items.map((n) => n.id))} className="inline-flex h-8 items-center gap-1 rounded-[6px] px-2 text-[11px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]" title="Mark all as read"><CheckCheck size={13} />Read all</button>
                <button onClick={() => setOpen(false)} className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)]" aria-label="Close"><X size={14} /></button>
              </div>
            </div>
            <div className="flex gap-1 border-b border-[var(--border-subtle)] px-3 py-2">
              {(['all','unread','system'] as const).map((t) => (
                <button key={t} onClick={() => setTab(t)} className={cn('rounded-[6px] px-2.5 py-1.5 text-[11px] font-medium capitalize transition-colors', tab === t ? 'bg-[rgba(255,255,255,0.08)] text-[var(--text)]' : 'text-[var(--text-muted)] hover:text-[var(--text)]')}>
                  {t === 'system' ? 'System' : t}
                </button>
              ))}
            </div>
            <div className="max-h-[420px] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[rgba(201,184,155,0.1)] text-[var(--accent)]"><CheckCircle2 size={18} /></div>
                  <p className="text-[13px] font-medium text-[var(--text)]">All caught up</p>
                  <p className="mt-1 text-[12px] text-[var(--text-muted)]">New activity will appear here.</p>
                </div>
              ) : groups.map((g) => (
                <div key={g.label} className="mb-2">
                  <p className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">{g.label}</p>
                  <ul className="space-y-0.5">
                    {g.items.map((n) => {
                      const inner = (
                        <div className={cn('flex items-start gap-3 rounded-[8px] px-2.5 py-2.5 hover:bg-[var(--surface-hover)]', !n.read && 'bg-[rgba(255,255,255,0.015)]')}>
                          <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); n.read ? markUnread(n.id) : markRead(n.id) }} className="mt-0.5 text-[var(--text-muted)] hover:text-[var(--accent)]" aria-label={n.read ? 'Mark unread' : 'Mark read'}>
                            {n.read ? <CheckCircle2 size={14} /> : <Circle size={14} className="text-[var(--accent)]" />}
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className={cn('text-[12px]', n.read ? 'text-[var(--text-secondary)]' : 'text-[var(--text)]')}>{n.title}</p>
                            <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">{new Date(n.createdAt).toLocaleString()}</p>
                          </div>
                          <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); dismiss(n.id) }} className="text-[var(--text-muted)] hover:text-[var(--text)]" aria-label="Dismiss"><X size={13} /></button>
                        </div>
                      )
                      return <li key={n.id}>{n.href ? <Link to={n.href} onClick={() => { markRead(n.id); setOpen(false) }} className="block">{inner}</Link> : inner}</li>
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
