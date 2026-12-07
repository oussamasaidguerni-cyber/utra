import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface WidgetFrameProps {
  title: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  noPadding?: boolean
}

export function WidgetFrame({ title, subtitle, action, children, className, noPadding }: WidgetFrameProps) {
  return (
    <section className={cn('flex h-full min-h-0 flex-col rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)]', className)}>
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
        <div className="min-w-0">
          <h3 className="text-[13px] font-medium tracking-[-0.01em] text-[var(--text)]">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">{subtitle}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className={cn('min-h-0 flex-1', noPadding ? '' : 'p-4')}>{children}</div>
    </section>
  )
}
