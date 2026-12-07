import type { ReactNode } from 'react'

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-start justify-center rounded-[var(--radius-lg)] border border-dashed border-[var(--border)] bg-[rgba(255,255,255,0.01)] px-6 py-10">
      {icon ? <div className="mb-4 text-[var(--text-muted)]">{icon}</div> : null}
      <h3 className="text-[15px] font-medium text-[var(--text)]">{title}</h3>
      {description ? <p className="mt-1.5 max-w-md text-[13px] leading-6 text-[var(--text-secondary)]">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}
