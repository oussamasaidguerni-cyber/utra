import { NavLink, useLocation } from 'react-router-dom'
import { Home, CheckSquare2, Plus, TrendingUp, MoreHorizontal } from 'lucide-react'
import { cn } from '@/lib/cn'

export function MobileBottomNav({ onCreate }: { onCreate: () => void }) {
  const location = useLocation()
  const is = (path: string) => (path === '/' ? location.pathname === '/' : location.pathname.startsWith(path))
  const moreActive = ['/projects', '/habits', '/objectives', '/journal', '/knowledge', '/finance', '/insights', '/spaces', '/settings', '/search', '/activity', '/more', '/calendar'].some((p) => location.pathname.startsWith(p))
    && !is('/tasks') && !is('/progress')

  const item = (active: boolean) => cn(
    'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium',
    active ? 'text-[var(--text)]' : 'text-[var(--text-muted)]'
  )

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] bg-[rgba(11,12,14,0.94)] backdrop-blur-md md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} aria-label="Mobile navigation">
      <div className="mx-auto flex h-[68px] max-w-lg items-end px-2">
        <NavLink to="/" className={item(is('/'))} aria-label="Home">
          <Home size={20} strokeWidth={is('/') ? 2 : 1.7} />
          <span>Home</span>
        </NavLink>
        <NavLink to="/tasks" className={item(is('/tasks'))} aria-label="Tasks">
          <CheckSquare2 size={20} strokeWidth={is('/tasks') ? 2 : 1.7} />
          <span>Tasks</span>
        </NavLink>
        <button onClick={onCreate} className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium text-[var(--text-muted)]" aria-label="Create">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#D6D9DE] text-[#111318] shadow-[0_6px_18px_rgba(0,0,0,0.35)] -mt-5 border border-[#E2E5E9]">
            <Plus size={22} />
          </span>
          <span className="mt-0.5">Create</span>
        </button>
        <NavLink to="/progress" className={item(is('/progress'))} aria-label="Progress">
          <TrendingUp size={20} strokeWidth={is('/progress') ? 2 : 1.7} />
          <span>Progress</span>
        </NavLink>
        <NavLink to="/more" className={item(moreActive)} aria-label="More">
          <MoreHorizontal size={20} strokeWidth={moreActive ? 2 : 1.7} />
          <span>More</span>
        </NavLink>
      </div>
    </nav>
  )
}
