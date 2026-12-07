import type { ReactNode } from 'react'

interface PageHeaderProps {
  title: string
  subtitle?: string
  actions?: ReactNode
  eyebrow?: string
}

export function PageHeader({ title, subtitle, actions, eyebrow }: PageHeaderProps) {
  return (
    <div className="mb-6 md:mb-7 flex flex-col gap-4 border-b border-[rgba(255,255,255,0.06)] pb-5 md:pb-6 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? <p className="section-label mb-2">{eyebrow}</p> : null}
        <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-[var(--text)] sm:text-[32px]">{title}</h1>
        {subtitle ? <p className="mt-2 max-w-2xl text-[14px] leading-6 text-[var(--text-secondary)]">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  )
}
