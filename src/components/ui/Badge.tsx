import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

type Tone = 'default' | 'muted' | 'success' | 'warn' | 'danger' | 'info'

const tones: Record<Tone, string> = {
  default: 'bg-[#23272E] text-[var(--text-secondary)] border-[var(--border)]',
  muted: 'bg-transparent text-[var(--text-muted)] border-[var(--border-subtle)]',
  success: 'bg-[var(--success-soft)] text-[#A9D2B2] border-[rgba(127,176,138,0.2)]',
  warn: 'bg-[var(--warn-soft)] text-[#E3C98F] border-[rgba(210,176,106,0.2)]',
  danger: 'bg-[var(--danger-soft)] text-[#E7A0A0] border-[rgba(212,106,106,0.2)]',
  info: 'bg-[var(--info-soft)] text-[#B3C9E2] border-[rgba(138,167,200,0.2)]',
}

export function Badge({ className, tone = 'default', ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 text-[11px] font-medium leading-4 tracking-[0.01em]',
        tones[tone],
        className,
      )}
      {...props}
    />
  )
}
