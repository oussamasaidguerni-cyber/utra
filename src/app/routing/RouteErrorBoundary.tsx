import { isRouteErrorResponse, useRouteError } from 'react-router-dom'

function messageFor(error: unknown) {
  if (isRouteErrorResponse(error)) return `${error.status} ${error.statusText}`
  if (error instanceof Error) return error.message
  return 'An unexpected error occurred.'
}

function isChunkLoadError(err: unknown) {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err)
  return /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk|error loading dynamically imported module/i.test(msg)
}

export function RouteErrorBoundary() {
  const error = useRouteError()
  const chunk = isChunkLoadError(error)

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex items-center justify-center px-6">
      <div className="max-w-lg w-full rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-md)]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">UTRA</p>
        <h1 className="mt-3 text-[22px] font-semibold tracking-[-0.01em] text-[var(--text)]">
          {chunk ? 'A new version of UTRA was loaded' : 'Something went wrong'}
        </h1>
        <p className="mt-3 text-[14px] leading-7 text-[var(--text-secondary)]">
          {chunk
            ? 'This page could not load because the app was updated in another session. Reload to fetch the latest version. Your local data stays on this device.'
            : 'The page hit an unexpected error. You can try again or return to Overview.'}
        </p>
        <div className="mt-4 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-[12px] text-[var(--text-muted)] break-words">
          {messageFor(error)}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            onClick={async () => {
              try {
                if ('serviceWorker' in navigator) {
                  const regs = await navigator.serviceWorker.getRegistrations()
                  await Promise.all(regs.map((r) => r.unregister().catch(() => undefined)))
                }
                if ('caches' in window) {
                  const keys = await caches.keys()
                  await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)))
                }
              } catch {}
              const url = new URL(window.location.origin + (import.meta.env.BASE_URL || '/'))
              url.searchParams.set('__utra_recovery', String(Date.now()))
              window.location.replace(url.toString())
            }}
            className="inline-flex items-center rounded-[8px] bg-[var(--primary)] px-3.5 py-2 text-[13px] font-medium text-[var(--primary-fg)]"
          >
            {chunk ? 'Reload latest version' : 'Reload app'}
          </button>
          <a href={import.meta.env.BASE_URL || '/'} className="inline-flex items-center rounded-[8px] border border-[var(--border)] px-3.5 py-2 text-[13px] font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]">Go to Overview</a>
        </div>
      </div>
    </div>
  )
}
