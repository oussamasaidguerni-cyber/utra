import { useMemo } from 'react'
import { Check, Flame } from 'lucide-react'
import { Link } from 'react-router-dom'
import { WidgetFrame } from '../WidgetFrame'
import type { WidgetRenderProps } from '../registry'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { habitsRepository } from '@/core/repositories/habits'
import { todayISO } from '@/lib/date'
import { cn } from '@/lib/cn'

export function HabitsSnapshotWidget(_props: WidgetRenderProps) {
  const settings = useAppStore((s) => s.settings)
  const { data: habits, refresh } = useRepoQuery(
    () => (settings?.activeSpaceId ? habitsRepository.listBySpace(settings.activeSpaceId) : Promise.resolve([])),
    [settings?.activeSpaceId],
  )

  const habitIds = useMemo(() => (habits ?? []).map((h) => h.id), [habits])
  const { data: entries } = useRepoQuery(
    () => habitsRepository.getEntriesForDate(habitIds, todayISO()),
    [habitIds.join(','), settings?.activeSpaceId],
  )

  const doneMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of entries ?? []) map.set(e.habitId, e.value)
    return map
  }, [entries])

  const items = (habits ?? []).slice(0, 6)
  const doneCount = items.filter((h) => (doneMap.get(h.id) ?? 0) >= (h.target ?? 1)).length

  return (
    <WidgetFrame
      title="Habits"
      subtitle={items.length > 0 ? `${doneCount}/${items.length} completed today` : 'Build consistency over time.'}
      action={<Link to="/habits" className="text-[12px] text-[var(--text-secondary)] hover:text-[var(--text)]">View all</Link>}
    >
      {items.length === 0 ? (
        <div className="flex h-full min-h-[140px] flex-col items-start justify-center">
          <Flame size={20} className="mb-3 text-[var(--text-muted)]" />
          <p className="text-[14px] text-[var(--text-secondary)]">No habits yet.</p>
          <p className="mt-1 text-[12px] text-[var(--text-muted)]">Create habits to track consistency.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((habit) => {
            const target = habit.target ?? 1
            const value = doneMap.get(habit.id) ?? 0
            const done = value >= target
            return (
              <li key={habit.id} className="flex items-center gap-3 rounded-[6px] border border-[var(--border-subtle)] bg-[rgba(255,255,255,0.01)] px-3 py-2.5">
                <button
                  onClick={async () => {
                    await habitsRepository.recordEntry(habit.id, done ? 0 : target, todayISO())
                    await refresh()
                    window.dispatchEvent(new CustomEvent('utra:data-changed'))
                  }}
                  className={cn(
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border transition-colors',
                    done ? 'border-[#7FB08A] bg-[rgba(127,176,138,0.15)] text-[#A9D2B2]' : 'border-[var(--border)] text-transparent hover:border-[#555B65]'
                  )}
                  aria-label={`Mark ${habit.name} ${done ? 'not done' : 'done'}`}
                >
                  <Check size={12} />
                </button>
                <div className="min-w-0 flex-1">
                  <p className={cn('truncate text-[13px]', done ? 'text-[var(--text-secondary)]' : 'text-[var(--text)]')}>{habit.name}</p>
                </div>
                <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                  {habit.type === 'binary' ? (done ? 'Done' : 'Today') : `${value}/${target}${habit.unit ? ` ${habit.unit}` : ''}`}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </WidgetFrame>
  )
}
