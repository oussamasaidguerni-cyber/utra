import { useEffect } from 'react'
import { RouterProvider } from 'react-router-dom'
import { router } from './routing/router'
import { useAppStore } from '@/stores/app-store'

function BootScreen({ error, onRetry, onReset }: { error?: string | null; onRetry: () => void; onReset: () => void }) {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex items-center justify-center px-6">
      <div className="max-w-md w-full">
        <div className="mb-6">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">UTRA</div>
          <h1 className="mt-3 text-[28px] font-semibold tracking-[-0.02em]">Personal operating system</h1>
          <p className="mt-3 text-[14px] leading-7 text-[var(--text-secondary)]">
            {error ? 'UTRA could not initialize local storage.' : 'Loading your workspace...'}
          </p>
        </div>
        {error ? (
          <div className="space-y-4">
            <div className="rounded-[8px] border border-[rgba(212,106,106,0.25)] bg-[rgba(212,106,106,0.06)] px-4 py-3 text-[13px] text-[#E7A0A0]">
              {error}
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={onRetry} className="inline-flex items-center rounded-[6px] bg-[#D6D9DE] px-3 py-2 text-[13px] font-medium text-[#111318] hover:bg-[#E2E5E9]">Retry</button>
              <button onClick={onReset} className="inline-flex items-center rounded-[6px] border border-[var(--border)] px-3 py-2 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]">Reset local data</button>
            </div>
            <p className="text-[12px] leading-6 text-[var(--text-muted)]">Reset local data rebuilds UTRA's local workspace on this device. Use it only if initialization is stuck or local data is corrupted.</p>
          </div>
        ) : (
          <div className="h-1 w-full overflow-hidden rounded-full bg-[#1D2026]">
            <div className="h-full w-1/3 rounded-full bg-[#AEB4BD] animate-pulse" />
          </div>
        )}
      </div>
    </div>
  )
}

export function App() {
  const ready = useAppStore((s) => s.ready)
  const error = useAppStore((s) => s.error)
  const init = useAppStore((s) => s.init)
  const retryInit = useAppStore((s) => s.retryInit)
  const resetLocalData = useAppStore((s) => s.resetLocalData)
  const reducedMotion = useAppStore((s) => s.settings?.reducedMotion ?? 'system')

  useEffect(() => {
    void init()
  }, [init])

  useEffect(() => {
    document.documentElement.dataset.reducedMotion = reducedMotion
  }, [reducedMotion])

  if (!ready) return <BootScreen error={error} onRetry={() => void retryInit()} onReset={() => void resetLocalData()} />
  return <RouterProvider router={router} />
}
