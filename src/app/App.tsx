import { useEffect } from 'react'
import { RouterProvider } from 'react-router-dom'
import { router } from './routing/router'
import { useAppStore } from '@/stores/app-store'

function BootScreen({ error }: { error?: string | null }) {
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
          <div className="rounded-[8px] border border-[rgba(212,106,106,0.25)] bg-[rgba(212,106,106,0.06)] px-4 py-3 text-[13px] text-[#E7A0A0]">
            {error}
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
  const reducedMotion = useAppStore((s) => s.settings?.reducedMotion ?? 'system')

  useEffect(() => {
    void init()
  }, [init])

  useEffect(() => {
    document.documentElement.dataset.reducedMotion = reducedMotion
  }, [reducedMotion])

  if (!ready) return <BootScreen error={error} />
  return <RouterProvider router={router} />
}
