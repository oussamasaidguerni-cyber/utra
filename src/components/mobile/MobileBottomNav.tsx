import { NavLink, useLocation } from 'react-router-dom'
import { Home, CheckSquare2, Plus, TrendingUp, Ellipsis } from 'lucide-react'
import { cn } from '@/lib/cn'

function haptic() {
  try { navigator.vibrate?.(10) } catch {}
}

export function MobileBottomNav({ onCreate }: { onCreate: () => void }) {
  const location = useLocation()
  const is = (path: string) => (path === '/' ? location.pathname === '/' : location.pathname.startsWith(path))
  const moreActive = ['/projects', '/habits', '/objectives', '/journal', '/knowledge', '/finance', '/insights', '/spaces', '/settings', '/search', '/activity', '/more', '/calendar'].some((p) => location.pathname.startsWith(p))
    && !is('/tasks') && !is('/progress')

  const item = (active: boolean) => cn(
    'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 pt-2 pb-1 text-[10px] font-medium tracking-[0.01em] transition-colors',
    active ? 'text-[var(--text)]' : 'text-[var(--text-muted)]'
  )

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[rgba(255,255,255,0.06)] bg-[rgba(16,17,18,0.82)] backdrop-blur-xl md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} aria-label="Mobile navigation">
      <div className="mx-auto flex h-[64px] max-w-lg items-end px-3">
        <NavLink to="/" className={item(is('/'))} aria-label="Home" onClick={haptic}>
          <Home size={22} strokeWidth={is('/') ? 2 : 1.6} />
          <span>Home</span>
        </NavLink>
        <NavLink to="/tasks" className={item(is('/tasks'))} aria-label="Tasks" onClick={haptic}>
          <CheckSquare2 size={22} strokeWidth={is('/tasks') ? 2 : 1.6} />
          <span>Tasks</span>
        </NavLink>
        <button onClick={() => { haptic(); onCreate() }} className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 pt-1 pb-1 text-[10px] font-medium text-[var(--text-muted)]" aria-label="Create">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--champagne)] text-[#141515] shadow-[0_8px_24px_rgba(0,0,0,0.35)] -mt-6 border border-[rgba(255,255,255,0.18)]">
            <Plus size={24} strokeWidth={2} />
          </span>
          <span className="mt-0.5">Create</span>
        </button>
        <NavLink to="/progress" className={item(is('/progress'))} aria-label="Progress" onClick={haptic}>
          <TrendingUp size={22} strokeWidth={is('/progress') ? 2 : 1.6} />
          <span>Progress</span>
        </NavLink>
        <NavLink to="/more" className={item(moreActive)} aria-label="More" onClick={haptic}>
          <Ellipsis size={22} strokeWidth={moreActive ? 2 : 1.6} />
          <span>More</span>
        </NavLink>
      </div>
    </nav>
  )
}
