import type { ReactNode } from 'react'

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
}

function DefaultIllustration() {
  return (
    <svg width="120" height="96" viewBox="0 0 120 96" fill="none" aria-hidden="true" className="text-[var(--text-muted)]">
      <rect x="18" y="18" width="84" height="60" rx="10" fill="var(--surface-2)" stroke="var(--border)" />
      <rect x="28" y="30" width="28" height="4" rx="2" fill="var(--accent)" fillOpacity="0.45" />
      <rect x="28" y="40" width="44" height="3" rx="1.5" fill="currentColor" fillOpacity="0.22" />
      <rect x="28" y="48" width="36" height="3" rx="1.5" fill="currentColor" fillOpacity="0.16" />
      <rect x="28" y="56" width="40" height="3" rx="1.5" fill="currentColor" fillOpacity="0.12" />
      <circle cx="84" cy="58" r="16" fill="var(--surface)" stroke="var(--border)" />
      <path d="M84 52v7l4 4" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="84" cy="58" r="10" stroke="var(--accent)" strokeOpacity="0.35" />
    </svg>
  )
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-start justify-center rounded-[var(--radius-lg)] border border-dashed border-[var(--border)] bg-[rgba(255,255,255,0.01)] px-6 py-10">
      <div className="mb-4 text-[var(--text-muted)]">{icon ?? <DefaultIllustration />}</div>
      <h3 className="text-[15px] font-medium text-[var(--text)]">{title}</h3>
      {description ? <p className="mt-1.5 max-w-md text-[13px] leading-6 text-[var(--text-secondary)]">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}
