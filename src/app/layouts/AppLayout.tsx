import { Outlet, useLocation } from 'react-router-dom'
import { Menu, Search } from 'lucide-react'
import { Sidebar } from '@/components/navigation/Sidebar'
import { MobileNav } from '@/components/navigation/MobileNav'
import { CommandPalette } from '@/components/navigation/CommandPalette'
import { KeyboardShortcuts } from '@/components/navigation/KeyboardShortcuts'
import { ConfirmDialogHost } from '@/components/ui/ConfirmDialog'
import { useAppStore } from '@/stores/app-store'
import { MODULES } from '@/lib/modules'

function usePageTitle() {
  const location = useLocation()
  if (location.pathname === '/') return 'Overview'
  const mod = MODULES.find((m) => m.route !== '/' && location.pathname.startsWith(m.route))
  if (mod) return mod.label
  if (location.pathname.startsWith('/spaces')) return 'Spaces'
  if (location.pathname.startsWith('/settings')) return 'Settings'
  return 'UTRA'
}

export function AppLayout() {
  const setMobileNavOpen = useAppStore((s) => s.setMobileNavOpen)
  const spaces = useAppStore((s) => s.spaces)
  const settings = useAppStore((s) => s.settings)
  const activeSpace = spaces.find((s) => s.id === settings?.activeSpaceId) ?? spaces[0]
  const title = usePageTitle()

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] md:flex">
      <Sidebar />
      <MobileNav />

      <CommandPalette />
      <KeyboardShortcuts />
      <ConfirmDialogHost />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[rgba(11,12,14,0.88)] px-4 backdrop-blur-md md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)] md:hidden"
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[12px] text-[var(--text-muted)]">
                <span className="truncate">{activeSpace?.name ?? 'Workspace'}</span>
                <span className="text-[var(--border)]">/</span>
                <span className="truncate text-[var(--text-secondary)]">{title}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => useAppStore.getState().setCommandPaletteOpen(true)}
              className="hidden sm:flex items-center gap-2 h-9 rounded-[6px] border border-[var(--border-subtle)] bg-[rgba(255,255,255,0.02)] px-3 text-[12px] text-[var(--text-muted)] hover:border-[var(--border)] hover:text-[var(--text-secondary)]"
            >
              <Search size={14} />
              <span>Command palette</span>
              <kbd className="ml-2 rounded-[4px] border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">Ctrl K</kbd>
            </button>
            <button
              onClick={() => useAppStore.getState().setCommandPaletteOpen(true)}
              className="sm:hidden inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
              aria-label="Open command palette"
            >
              <Search size={18} />
            </button>
          </div>
        </header>

        <main className="px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto w-full max-w-[1520px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
