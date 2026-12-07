import { useEffect, useRef } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { X, Boxes, Settings2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { MODULES } from '@/lib/modules'
import { useAppStore } from '@/stores/app-store'

export function MobileNav() {
  const open = useAppStore((s) => s.mobileNavOpen)
  const setOpen = useAppStore((s) => s.setMobileNavOpen)
  const spaces = useAppStore((s) => s.spaces)
  const settings = useAppStore((s) => s.settings)
  const setActiveSpace = useAppStore((s) => s.setActiveSpace)
  const location = useLocation()
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 0)
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.clearTimeout(focusTimer)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, setOpen])

  const activeSpace = spaces.find((s) => s.id === settings?.activeSpaceId) ?? spaces[0] ?? null
  const enabled = settings?.enabledModules ?? []
  const mainModules = MODULES.filter((m) => !m.optional && enabled.includes(m.id))
  const optionalModules = MODULES.filter((m) => m.optional && enabled.includes(m.id))

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
      <button className="absolute inset-0 bg-black/55" aria-label="Close navigation" onClick={() => setOpen(false)} />
      <div className="absolute inset-y-0 left-0 w-[min(86vw,320px)] border-r border-[var(--border)] bg-[var(--bg-secondary)] shadow-[var(--shadow-lg)] flex flex-col">
        <div className="flex items-center justify-between h-[60px] px-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-[6px] bg-[#1E2228] border border-[var(--border)] text-[var(--text-secondary)]">
              <Icon name={activeSpace?.icon ?? 'Circle'} size={15} />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)] leading-none mb-1">UTRA</div>
              <div className="text-[13px] font-medium text-[var(--text)] truncate">{activeSpace?.name ?? 'Workspace'}</div>
            </div>
          </div>
          <button ref={closeRef} onClick={() => setOpen(false)} aria-label="Close navigation" className="h-9 w-9 inline-flex items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)]">
            <X size={18} />
          </button>
        </div>

        <div className="px-3 py-3 border-b border-[var(--border-subtle)]">
          <p className="section-label px-2 mb-2">Space</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {spaces.map((space) => (
              <button
                key={space.id}
                onClick={() => setActiveSpace(space.id)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-[6px] border px-2.5 py-1.5 text-[12px] whitespace-nowrap',
                  space.id === activeSpace?.id
                    ? 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
                    : 'bg-transparent border-[var(--border-subtle)] text-[var(--text-secondary)]',
                )}
              >
                <Icon name={space.icon} size={13} />
                <span>{space.name}</span>
              </button>
            ))}
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <p className="section-label px-2 mb-2">Workspace</p>
          <div className="space-y-0.5">
            {mainModules.map((m) => {
              const active = m.route === '/' ? location.pathname === '/' : location.pathname.startsWith(m.route)
              return (
                <NavLink
                  key={m.id}
                  to={m.route}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'flex items-center gap-3 rounded-[6px] px-3 py-2.5 text-[14px]',
                    active ? 'bg-[#1C2026] text-[var(--text)]' : 'text-[var(--text-secondary)]',
                  )}
                >
                  <Icon name={m.icon} size={17} className={active ? 'text-[var(--text)]' : 'text-[var(--text-muted)]'} />
                  <span>{m.label}</span>
                </NavLink>
              )
            })}
          </div>

          {optionalModules.length > 0 && (
            <>
              <p className="section-label px-2 mt-6 mb-2">Modules</p>
              <div className="space-y-0.5">
                {optionalModules.map((m) => {
                  const active = location.pathname.startsWith(m.route)
                  return (
                    <NavLink key={m.id} to={m.route} onClick={() => setOpen(false)} className={cn('flex items-center gap-3 rounded-[6px] px-3 py-2.5 text-[14px]', active ? 'bg-[#1C2026] text-[var(--text)]' : 'text-[var(--text-secondary)]')}>
                      <Icon name={m.icon} size={17} className={active ? 'text-[var(--text)]' : 'text-[var(--text-muted)]'} />
                      <span>{m.label}</span>
                    </NavLink>
                  )
                })}
              </div>
            </>
          )}

          <p className="section-label px-2 mt-6 mb-2">System</p>
          <div className="space-y-0.5">
            <NavLink to="/spaces" onClick={() => setOpen(false)} className={({ isActive }) => cn('flex items-center gap-3 rounded-[6px] px-3 py-2.5 text-[14px]', isActive ? 'bg-[#1C2026] text-[var(--text)]' : 'text-[var(--text-secondary)]')}>
              <Boxes size={17} className="text-[var(--text-muted)]" />
              <span>Spaces</span>
            </NavLink>
            <NavLink to="/settings" onClick={() => setOpen(false)} className={({ isActive }) => cn('flex items-center gap-3 rounded-[6px] px-3 py-2.5 text-[14px]', isActive ? 'bg-[#1C2026] text-[var(--text)]' : 'text-[var(--text-secondary)]')}>
              <Settings2 size={17} className="text-[var(--text-muted)]" />
              <span>Settings</span>
            </NavLink>
          </div>
        </nav>
      </div>
    </div>
  )
}
