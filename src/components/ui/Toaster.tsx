import { X } from 'lucide-react'
import { useToastStore } from '@/stores/toast-store'
import { cn } from '@/lib/cn'

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts)
  const dismiss = useToastStore((s) => s.dismiss)
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:px-6" aria-live="polite" aria-label="Notifications">
      {toasts.map((t) => (
        <div key={t.id} className={cn('pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-[10px] border px-3.5 py-3 shadow-[var(--shadow-md)] backdrop-blur-md animate-[fadeSlideUp_.18s_ease-out]', t.tone === 'danger' ? 'border-[rgba(199,127,127,0.25)] bg-[rgba(40,24,24,0.92)]' : 'border-[var(--border)] bg-[rgba(23,25,27,0.94)]')}>
          <p className="flex-1 text-[13px] text-[var(--text)]">{t.message}</p>
          {t.actionLabel && t.onAction ? (
            <button onClick={async () => { await t.onAction?.(); dismiss(t.id) }} className="shrink-0 text-[12px] font-medium text-[var(--champagne)] hover:underline">{t.actionLabel}</button>
          ) : null}
          <button onClick={() => dismiss(t.id)} className="shrink-0 text-[var(--text-muted)] hover:text-[var(--text)]" aria-label="Dismiss"><X size={14} /></button>
        </div>
      ))}
    </div>
  )
}
