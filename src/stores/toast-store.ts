import { create } from 'zustand'

export type Toast = {
  id: string
  message: string
  actionLabel?: string
  onAction?: () => void | Promise<void>
  tone?: 'default' | 'success' | 'danger'
  duration?: number
}

type ToastState = {
  toasts: Toast[]
  push: (toast: Omit<Toast, 'id'>) => string
  dismiss: (id: string) => void
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (toast) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    set((s) => ({ toasts: [...s.toasts.filter((t) => t.message !== toast.message || t.actionLabel !== toast.actionLabel).slice(-2), { ...toast, id }] }))
    const ms = toast.duration ?? (toast.onAction ? 5000 : 2600)
    window.setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), ms)
    return id
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

export function toast(message: string, opts?: Omit<Toast, 'id' | 'message'>) {
  return useToastStore.getState().push({ message, ...opts })
}
