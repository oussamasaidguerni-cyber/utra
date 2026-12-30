import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Search, Settings2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Sidebar } from '@/components/navigation/Sidebar'
import { MobileNav } from '@/components/navigation/MobileNav'
import { CommandPalette } from '@/components/navigation/CommandPalette'
import { KeyboardShortcuts } from '@/components/navigation/KeyboardShortcuts'
import { ConfirmDialogHost } from '@/components/ui/ConfirmDialog'
import { Toaster } from '@/components/ui/Toaster'
import { NotificationCenter } from '@/components/notifications/NotificationCenter'
import { useNavigationGestures } from '@/hooks/useNavigationGestures'
import { AppearanceApplier } from '@/components/AppearanceApplier'
import { MobileBottomNav } from '@/components/mobile/MobileBottomNav'
import { QuickCreateSheet } from '@/components/mobile/QuickCreateSheet'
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
  useNavigationGestures()
  const spaces = useAppStore((s) => s.spaces)
  const settings = useAppStore((s) => s.settings)
  const activeSpace = spaces.find((s) => s.id === settings?.activeSpaceId) ?? spaces[0]
  const title = usePageTitle()
  const [quickCreateOpen, setQuickCreateOpen] = useState(false)

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] md:flex">
      <Sidebar />
      <MobileNav />

      <AppearanceApplier />
      <CommandPalette />
      <KeyboardShortcuts />
      <ConfirmDialogHost />
      <Toaster />
      <QuickCreateSheet open={quickCreateOpen} onClose={() => setQuickCreateOpen(false)} />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex min-h-[56px] items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.06)] bg-[rgba(11,12,14,0.84)] px-4 backdrop-blur-xl md:h-[60px] md:px-6" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <div className="flex min-w-0 items-center gap-3 py-2 md:py-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[12px] text-[var(--text-muted)]">
                <span className="truncate">{activeSpace?.name ?? 'Workspace'}</span>
                <span className="text-[rgba(255,255,255,0.12)]">/</span>
                <span className="truncate text-[var(--text-secondary)]">{title}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => useAppStore.getState().setCommandPaletteOpen(true)}
              className="hidden sm:flex items-center gap-2 h-9 rounded-[6px] border border-[var(--border-subtle)] bg-[rgba(255,255,255,0.02)] px-3 text-[12px] text-[var(--text-muted)] hover:border-[var(--border)] hover:text-[var(--text-secondary)]"
            >
              <Search size={14} />
              <span>Command palette</span>
              <kbd className="ml-2 rounded-[4px] border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">Ctrl K</kbd>
            </button>
            <NotificationCenter />
            <Link
              to="/search"
              className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
              aria-label="Search"
            >
              <Search size={18} />
            </Link>
            <Link
              to="/settings"
              className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
              aria-label="Settings"
            >
              <Settings2 size={18} />
            </Link>
          </div>
        </header>

        <main className="px-4 py-5 pb-[calc(88px+env(safe-area-inset-bottom))] md:px-8 md:py-8 md:pb-8">
          <div className="mx-auto w-full max-w-[1520px]">
            <Outlet />
          </div>
        </main>
      </div>
      <MobileBottomNav onCreate={() => setQuickCreateOpen(true)} />
    </div>
  )
}
