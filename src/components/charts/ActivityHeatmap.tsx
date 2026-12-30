import { useMemo, useState } from 'react'
import { toISODate, addDays, parseISODate, todayISO } from '@/lib/date'

type Props = {
  data: Record<string, number>
  days?: number
  title?: string
}

function level(count: number, max: number) {
  if (count <= 0) return 0
  if (max <= 1) return count > 0 ? 3 : 0
  const r = count / max
  if (r <= 0.25) return 1
  if (r <= 0.5) return 2
  if (r <= 0.75) return 3
  return 4
}

const COLORS = [
  'rgba(255,255,255,0.04)',
  'rgba(201,184,155,0.18)',
  'rgba(201,184,155,0.35)',
  'rgba(201,184,155,0.58)',
  'rgba(201,184,155,0.85)',
]

export function ActivityHeatmap({ data, days = 140, title = 'Activity' }: Props) {
  const [hover, setHover] = useState<{ date: string; count: number; x: number; y: number } | null>(null)
  const { cells, weeks, max, total } = useMemo(() => {
    const end = todayISO()
    const start = addDays(end, -(days - 1))
    const startDate = parseISODate(start)
    const day = startDate.getDay()
    const diff = (day === 0 ? -6 : 1) - day
    const aligned = addDays(start, diff)
    const cells: Array<{ date: string; count: number; col: number; row: number }> = []
    let max = 0
    let total = 0
    for (let col = 0; col < 60; col++) {
      let anyInRange = false
      for (let row = 0; row < 7; row++) {
        const iso = addDays(aligned, col * 7 + row)
        if (iso > end) continue
        if (iso < start) continue
        anyInRange = true
        const count = data[iso] ?? 0
        if (count > max) max = count
        total += count
        cells.push({ date: iso, count, col, row })
      }
      if (!anyInRange && addDays(aligned, col * 7) > end) break
    }
    const weeks = Math.max(1, ...cells.map((c) => c.col + 1))
    return { cells, weeks, max, total }
  }, [data, days])

  const cell = 11
  const gap = 3
  const w = weeks * (cell + gap) + 2
  const h = 7 * (cell + gap) + 2

  return (
    <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-[var(--text)]">{title}</p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{total} recorded actions in the last {days} days</p>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
          <span>Less</span>
          {COLORS.map((c, i) => <span key={i} className="h-2.5 w-2.5 rounded-[2px]" style={{ background: c }} />)}
          <span>More</span>
        </div>
      </div>
      <div className="relative overflow-x-auto">
        <svg width={w} height={h} className="block" role="img" aria-label="Activity heatmap">
          {cells.map((c) => (
            <rect
              key={c.date}
              x={c.col * (cell + gap)}
              y={c.row * (cell + gap)}
              width={cell}
              height={cell}
              rx={3}
              fill={COLORS[level(c.count, max)]}
              onMouseEnter={(e) => {
                const r = (e.target as SVGRectElement).getBoundingClientRect()
                setHover({ date: c.date, count: c.count, x: r.left + r.width / 2, y: r.top })
              }}
              onMouseLeave={() => setHover(null)}
            />
          ))}
        </svg>
        {hover && (
          <div className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full rounded-[8px] border border-[var(--border)] bg-[rgba(23,25,27,0.96)] px-2.5 py-1.5 text-[11px] text-[var(--text)] shadow-[var(--shadow-md)]" style={{ left: hover.x, top: hover.y - 8 }}>
            <span className="font-medium">{hover.count}</span> <span className="text-[var(--text-muted)]">on {hover.date}</span>
          </div>
        )}
      </div>
    </div>
  )
}
