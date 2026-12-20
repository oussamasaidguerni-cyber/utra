import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Circle, Sparkles, X } from 'lucide-react'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { tasksRepository } from '@/core/repositories/tasks'
import { projectsRepository } from '@/core/repositories/projects'
import { habitsRepository } from '@/core/repositories/habits'
import { journalRepository } from '@/core/repositories/journal'
import { notesRepository } from '@/core/repositories/knowledge'
import { cn } from '@/lib/cn'

interface StarterStep {
  id: string
  label: string
  description: string
  href: string
  done: boolean
}

export function GettingStarted() {
  const settings = useAppStore((s) => s.settings)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const spaceId = settings?.activeSpaceId

  const { data } = useRepoQuery(async () => {
    if (!spaceId) return { tasks: 0, projects: 0, habits: 0, journal: 0, notes: 0 }
    const [tasks, projects, habits, journal, notes] = await Promise.all([
      tasksRepository.listBySpace(spaceId),
      projectsRepository.listBySpace(spaceId),
      habitsRepository.listBySpace(spaceId),
      journalRepository.listBySpace(spaceId),
      notesRepository.listBySpace(spaceId),
    ])
    return {
      tasks: tasks.length,
      projects: projects.length,
      habits: habits.length,
      journal: journal.length,
      notes: notes.length,
    }
  }, [spaceId])

  const steps = useMemo<StarterStep[]>(() => {
    const counts = data ?? { tasks: 0, projects: 0, habits: 0, journal: 0, notes: 0 }
    return [
      {
        id: 'task',
        label: 'Capture your first task',
        description: 'Tasks are the daily unit of work across every space.',
        href: '/tasks?new=1',
        done: counts.tasks > 0,
      },
      {
        id: 'project',
        label: 'Group work into a project',
        description: 'Projects connect tasks to a real outcome.',
        href: '/projects',
        done: counts.projects > 0,
      },
      {
        id: 'habit',
        label: 'Add a habit you want to keep',
        description: 'Track consistency without streak pressure.',
        href: '/habits',
        done: counts.habits > 0,
      },
      {
        id: 'journal',
        label: 'Write a journal entry',
        description: 'A private record of the day, linked to your work if useful.',
        href: '/journal?new=1',
        done: counts.journal > 0,
      },
      {
        id: 'note',
        label: 'Save a note or reference',
        description: 'Keep knowledge searchable from the command palette.',
        href: '/knowledge?new=1',
        done: counts.notes > 0,
      },
    ]
  }, [data])

  if (!settings || settings.onboardingDismissed) return null

  const completed = steps.filter((step) => step.done).length
  const pct = Math.round((completed / steps.length) * 100)

  return (
    <section className="mb-6 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[var(--border)] text-[var(--text-secondary)]">
            <Sparkles size={15} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-[var(--text)]">Get started</h2>
            <p className="mt-1 text-[12px] leading-5 text-[var(--text-secondary)]">
              {completed === steps.length
                ? 'You have covered the basics. Everything else is yours to shape.'
                : 'A few real steps to make this workspace yours.'}
            </p>
          </div>
        </div>
        <button
          onClick={() => void updateSettings({ onboardingDismissed: true })}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
          aria-label="Dismiss getting started"
        >
          <X size={15} />
        </button>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <div className="h-1.5 flex-1 rounded-full bg-[#23272D]">
          <div className="h-1.5 rounded-full bg-[#AEB4BD] transition-[width]" style={{ width: `${pct}%` }} />
        </div>
        <span className="shrink-0 text-[11px] tabular-nums text-[var(--text-muted)]">{completed}/{steps.length}</span>
      </div>

      <ul className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {steps.map((step) => (
          <li key={step.id}>
            <Link
              to={step.href}
              className={cn(
                'group flex h-full items-start gap-3 rounded-[8px] border px-3 py-2.5 transition-colors',
                step.done
                  ? 'border-[rgba(127,176,138,0.2)] bg-[rgba(127,176,138,0.04)]'
                  : 'border-[var(--border-subtle)] hover:border-[var(--border)] hover:bg-[var(--surface)]',
              )}
            >
              <span className={cn('mt-0.5 shrink-0', step.done ? 'text-[var(--success)]' : 'text-[var(--text-muted)]')}>
                {step.done ? <Check size={14} /> : <Circle size={14} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn('block text-[12px] font-medium', step.done ? 'text-[var(--text-secondary)]' : 'text-[var(--text)]')}>{step.label}</span>
                <span className="mt-0.5 block text-[11px] leading-5 text-[var(--text-muted)]">{step.description}</span>
              </span>
              <ArrowRight size={13} className="mt-0.5 shrink-0 text-[var(--text-muted)] opacity-0 transition-opacity group-hover:opacity-100" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
