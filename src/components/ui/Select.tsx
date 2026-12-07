import { forwardRef, type SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'
import { ChevronDown } from 'lucide-react'

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...props },
  ref,
) {
  return (
    <div className="relative">
      <select
        ref={ref}
        className={cn(
          'h-9 w-full appearance-none rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-secondary)] px-3 pr-9 text-[14px] text-[var(--text)] transition-colors duration-150 hover:border-[#3A3F47] focus:border-[#6E7580] focus:outline-none',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[var(--text-muted)]" />
    </div>
  )
})
