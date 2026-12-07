import { NavLink, useLocation } from 'react-router-dom'
import { ChevronDown, PanelLeftClose, PanelLeftOpen, Settings2, Boxes, History, Search } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { MODULES } from '@/lib/modules'
import { useAppStore } from '@/stores/app-store'
import { useMemo, useState } from 'react'

export function Sidebar() {
  const location = useLocation()
  const spaces = useAppStore((s) => s.spaces)
  const settings = useAppStore((s) => s.settings)
  const workspace = useAppStore((s) => s.workspace)
  const setActiveSpace = useAppStore((s) => s.setActiveSpace)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const collapsed = settings?.sidebarCollapsed ?? false
  const [spaceMenuOpen, setSpaceMenuOpen] = useState(false)

  const activeSpace = useMemo(
    () => spaces.find((s) => s.id === settings?.activeSpaceId) ?? spaces[0] ?? null,
    [spaces, settings?.activeSpaceId],
  )

  const enabled = settings?.enabledModules ?? []
  const mainModules = MODULES.filter((m) => !m.optional && enabled.includes(m.id))
  const optionalModules = MODULES.filter((m) => m.optional && enabled.includes(m.id))

  return (
    <aside
      className={cn(
        'hidden md:flex md:flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] h-screen sticky top-0 transition-[width] duration-200',
        collapsed ? 'w-[72px]' : 'w-[260px]',
      )}
    >
      <div className={cn('flex items-center gap-3 px-4 h-[60px] border-b border-[var(--border-subtle)]', collapsed && 'justify-center px-2')}>
        <button
          onClick={() => setSpaceMenuOpen((v) => !v)}
          className={cn(
            'flex items-center gap-3 min-w-0 rounded-[6px] hover:bg-[var(--surface-hover)] transition-colors',
            collapsed ? 'h-9 w-9 justify-center' : 'px-2 py-1.5 -ml-2 flex-1',
          )}
          title={activeSpace?.name ?? 'Space'}
          aria-label="Switch space"
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] bg-[#1E2228] border border-[var(--border)] text-[var(--text-secondary)]">
            <Icon name={activeSpace?.icon ?? 'Circle'} size={14} />
          </div>
          {!collapsed && (
            <>
              <div className="min-w-0 flex-1 text-left">
                <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)] leading-none mb-1">UTRA</div>
                <div className="text-[13px] font-medium text-[var(--text)] truncate leading-tight">{activeSpace?.name ?? 'Workspace'}</div>
              </div>
              <ChevronDown size={14} className="text-[var(--text-muted)] shrink-0" />
            </>
          )}
        </button>
      </div>

      {spaceMenuOpen && !collapsed && (
        <div className="mx-3 mt-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[var(--shadow-md)]">
          <div className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">Spaces</div>
          {spaces.map((space) => (
            <button
              key={space.id}
              onClick={async () => {
                await setActiveSpace(space.id)
                setSpaceMenuOpen(false)
              }}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-[5px] px-2 py-2 text-[13px] transition-colors',
                space.id === activeSpace?.id ? 'bg-[var(--surface-hover)] text-[var(--text)]' : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
              )}
            >
              <Icon name={space.icon} size={14} className="shrink-0 text-[var(--text-muted)]" />
              <span className="truncate">{space.name}</span>
            </button>
          ))}
          <div className="mt-1 border-t border-[var(--border-subtle)] pt-1">
            <NavLink
              to="/spaces"
              onClick={() => setSpaceMenuOpen(false)}
              className="flex w-full items-center gap-2.5 rounded-[5px] px-2 py-2 text-[13px] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
            >
              <Boxes size={14} className="shrink-0 text-[var(--text-muted)]" />
              <span>Manage spaces</span>
            </NavLink>
          </div>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <div className={cn('mb-2 px-2', collapsed && 'px-0 text-center')}>
          {!collapsed ? <p className="section-label">Workspace</p> : <div className="mx-auto mb-2 h-px w-6 bg-[var(--border)]" />}
        </div>
        <div className="space-y-0.5">
          {mainModules.map((m) => {
            const active = m.route === '/' ? location.pathname === '/' : location.pathname.startsWith(m.route)
            return (
              <NavLink
                key={m.id}
                to={m.route}
                title={collapsed ? m.label : undefined}
                className={cn(
                  'group flex items-center gap-3 rounded-[6px] px-2.5 py-2 text-[13px] transition-colors',
                  active
                    ? 'bg-[#1C2026] text-[var(--text)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
                  collapsed && 'justify-center px-0',
                )}
              >
                <Icon name={m.icon} size={16} className={cn('shrink-0', active ? 'text-[var(--text)]' : 'text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]')} />
                {!collapsed && <span className="truncate">{m.label}</span>}
              </NavLink>
            )
          })}
        </div>

        {optionalModules.length > 0 && (
          <>
            <div className={cn('mt-6 mb-2 px-2', collapsed && 'px-0 text-center')}>
              {!collapsed ? <p className="section-label">Modules</p> : <div className="mx-auto mb-2 h-px w-6 bg-[var(--border)]" />}
            </div>
            <div className="space-y-0.5">
              {optionalModules.map((m) => {
                const active = location.pathname.startsWith(m.route)
                return (
                  <NavLink
                    key={m.id}
                    to={m.route}
                    title={collapsed ? m.label : undefined}
                    className={cn(
                      'group flex items-center gap-3 rounded-[6px] px-2.5 py-2 text-[13px] transition-colors',
                      active
                        ? 'bg-[#1C2026] text-[var(--text)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
                      collapsed && 'justify-center px-0',
                    )}
                  >
                    <Icon name={m.icon} size={16} className={cn('shrink-0', active ? 'text-[var(--text)]' : 'text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]')} />
                    {!collapsed && <span className="truncate">{m.label}</span>}
                  </NavLink>
                )
              })}
            </div>
          </>
        )}

        <div className={cn('mt-6 mb-2 px-2', collapsed && 'px-0 text-center')}>
          {!collapsed ? <p className="section-label">System</p> : <div className="mx-auto mb-2 h-px w-6 bg-[var(--border)]" />}
        </div>
        <div className="space-y-0.5">
          <NavLink
            to="/search"
            title={collapsed ? 'Search' : undefined}
            className={({ isActive }) =>
              cn(
                'group flex items-center gap-3 rounded-[6px] px-2.5 py-2 text-[13px] transition-colors',
                isActive ? 'bg-[#1C2026] text-[var(--text)]' : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
                collapsed && 'justify-center px-0',
              )
            }
          >
            <Search size={16} className="shrink-0 text-[var(--text-muted)]" />
            {!collapsed && <span>Search</span>}
          </NavLink>
          <NavLink
            to="/activity"
            title={collapsed ? 'Activity' : undefined}
            className={({ isActive }) =>
              cn(
                'group flex items-center gap-3 rounded-[6px] px-2.5 py-2 text-[13px] transition-colors',
                isActive ? 'bg-[#1C2026] text-[var(--text)]' : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
                collapsed && 'justify-center px-0',
              )
            }
          >
            <History size={16} className="shrink-0 text-[var(--text-muted)]" />
            {!collapsed && <span>Activity</span>}
          </NavLink>
          <NavLink
            to="/spaces"
            title={collapsed ? 'Spaces' : undefined}
            className={({ isActive }) =>
              cn(
                'group flex items-center gap-3 rounded-[6px] px-2.5 py-2 text-[13px] transition-colors',
                isActive ? 'bg-[#1C2026] text-[var(--text)]' : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
                collapsed && 'justify-center px-0',
              )
            }
          >
            <Boxes size={16} className="shrink-0 text-[var(--text-muted)]" />
            {!collapsed && <span>Spaces</span>}
          </NavLink>
          <NavLink
            to="/settings"
            title={collapsed ? 'Settings' : undefined}
            className={({ isActive }) =>
              cn(
                'group flex items-center gap-3 rounded-[6px] px-2.5 py-2 text-[13px] transition-colors',
                isActive ? 'bg-[#1C2026] text-[var(--text)]' : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
                collapsed && 'justify-center px-0',
              )
            }
          >
            <Settings2 size={16} className="shrink-0 text-[var(--text-muted)]" />
            {!collapsed && <span>Settings</span>}
          </NavLink>
        </div>
      </nav>

      <div className={cn('border-t border-[var(--border-subtle)] p-3', collapsed && 'flex justify-center')}>
        <button
          onClick={() => updateSettings({ sidebarCollapsed: !collapsed })}
          className="flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>
        {!collapsed && workspace ? (
          <p className="mt-3 px-1 text-[11px] text-[var(--text-muted)] truncate">{workspace.name}</p>
        ) : null}
      </div>
    </aside>
  )
}
