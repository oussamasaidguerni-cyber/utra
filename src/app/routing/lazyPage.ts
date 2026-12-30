import { lazy, type ComponentType } from 'react'

const RELOAD_KEY = 'utra:chunk-reload'

function isChunkLoadError(err: unknown) {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err)
  return /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk|error loading dynamically imported module/i.test(msg)
}

async function recoverFromStaleAssets() {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations()
      await Promise.all(regs.map((r) => r.update().catch(() => undefined)))
    }
  } catch {
    // ignore
  }
}

export function lazyPage<T extends ComponentType<any>>(loader: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      const mod = await loader()
      sessionStorage.removeItem(RELOAD_KEY)
      return mod
    } catch (err) {
      if (isChunkLoadError(err) && typeof window !== 'undefined') {
        const last = Number(sessionStorage.getItem(RELOAD_KEY) || '0')
        const now = Date.now()
        if (!last || now - last > 30_000) {
          sessionStorage.setItem(RELOAD_KEY, String(now))
          void recoverFromStaleAssets().finally(() => {
            const url = new URL(window.location.href)
            url.searchParams.set('__utra_reload', String(now))
            window.location.replace(url.toString())
          })
          return new Promise<{ default: T }>(() => {})
        }
        // Second failure: clear SW registration/caches as last resort, then show error boundary.
        try {
          if ('serviceWorker' in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations()
            await Promise.all(regs.map((r) => r.unregister().catch(() => undefined)))
          }
          if ('caches' in window) {
            const keys = await caches.keys()
            await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)))
          }
        } catch {
          // ignore
        }
      }
      throw err
    }
  })
}
