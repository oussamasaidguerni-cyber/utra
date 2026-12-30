import { create } from 'zustand'

export type AppNotification = {
  id: string
  title: string
  body?: string
  createdAt: string
  read: boolean
  href?: string
  kind: 'system' | 'activity'
}

type State = {
  items: AppNotification[]
  readIds: Record<string, boolean>
  dismissedIds: Record<string, boolean>
  open: boolean
  setOpen: (open: boolean) => void
  markRead: (id: string) => void
  markUnread: (id: string) => void
  markAllRead: (ids: string[]) => void
  dismiss: (id: string) => void
  syncFromActivity: (events: Array<{ id: string; type: string; createdAt: string; entityId?: string; entityType?: string }>) => void
}

const READ_KEY = 'utra.notifications.read'
const DISMISSED_KEY = 'utra.notifications.dismissed'
function load(key: string): Record<string, boolean> {
  try { return JSON.parse(localStorage.getItem(key) || '{}') } catch { return {} }
}
function save(key: string, v: Record<string, boolean>) { localStorage.setItem(key, JSON.stringify(v)) }

function hrefFor(entityType?: string, entityId?: string) {
  if (!entityType || !entityId) return undefined
  if (entityType === 'task') return `/tasks/${entityId}`
  if (entityType === 'project') return `/projects/${entityId}`
  if (entityType === 'objective') return `/objectives/${entityId}`
  if (entityType === 'journal') return `/journal/${entityId}`
  if (entityType === 'note') return `/knowledge/${entityId}`
  if (entityType === 'habit') return `/habits?habit=${entityId}`
  return undefined
}

export const useNotificationStore = create<State>((set, get) => ({
  items: [],
  readIds: load(READ_KEY),
  dismissedIds: load(DISMISSED_KEY),
  open: false,
  setOpen: (open) => set({ open }),
  markRead: (id) => set((s) => { const readIds = { ...s.readIds, [id]: true }; save(READ_KEY, readIds); return { readIds, items: s.items.map((n) => n.id === id ? { ...n, read: true } : n) } }),
  markUnread: (id) => set((s) => { const readIds = { ...s.readIds }; delete readIds[id]; save(READ_KEY, readIds); return { readIds, items: s.items.map((n) => n.id === id ? { ...n, read: false } : n) } }),
  markAllRead: (ids) => set((s) => { const readIds = { ...s.readIds }; ids.forEach((id) => { readIds[id] = true }); save(READ_KEY, readIds); return { readIds, items: s.items.map((n) => ids.includes(n.id) ? { ...n, read: true } : n) } }),
  dismiss: (id) => set((s) => { const dismissedIds = { ...s.dismissedIds, [id]: true }; save(DISMISSED_KEY, dismissedIds); return { dismissedIds, items: s.items.filter((n) => n.id !== id) } }),
  syncFromActivity: (events) => {
    const { readIds, dismissedIds } = get()
    const items: AppNotification[] = events
      .filter((e) => !dismissedIds[e.id])
      .slice(0, 40)
      .map((e) => ({
        id: e.id,
        title: e.type.replace(/[._]/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()),
        body: e.entityType ? `${e.entityType}` : undefined,
        createdAt: e.createdAt,
        read: Boolean(readIds[e.id]),
        href: hrefFor(e.entityType, e.entityId),
        kind: 'activity' as const,
      }))
    set({ items })
  },
}))
