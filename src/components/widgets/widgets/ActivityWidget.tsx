import { Activity } from 'lucide-react'
import { WidgetFrame } from '../WidgetFrame'
import type { WidgetRenderProps } from '../registry'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { activityRepository } from '@/core/repositories/activity'
import { formatDateMedium } from '@/lib/date'

function labelForType(type: string): string {
  const map: Record<string, string> = {
    'task.created': 'Task created',
    'task.completed': 'Task completed',
    'task.reopened': 'Task reopened',
    'task.updated': 'Task updated',
    'project.created': 'Project created',
    'project.updated': 'Project updated',
    'project.completed': 'Project completed',
    'habit.recorded': 'Habit recorded',
    'objective.created': 'Objective created',
    'objective.milestone_completed': 'Milestone completed',
    'journal.created': 'Journal entry created',
    'journal.updated': 'Journal entry updated',
  }
  return map[type] ?? type
}

export function ActivityWidget(_props: WidgetRenderProps) {
  const workspace = useAppStore((s) => s.workspace)
  const { data: events } = useRepoQuery(
    () => (workspace ? activityRepository.listRecent(workspace.id, 8) : Promise.resolve([])),
    [workspace?.id],
  )

  const items = events ?? []

  return (
    <WidgetFrame title="Activity" subtitle="Recent recorded actions.">
      {items.length === 0 ? (
        <div className="flex h-full min-h-[140px] flex-col items-start justify-center">
          <Activity size={20} className="mb-3 text-[var(--text-muted)]" />
          <p className="text-[14px] text-[var(--text-secondary)]">No activity yet.</p>
          <p className="mt-1 text-[12px] text-[var(--text-muted)]">Actions like completing tasks and recording habits will appear here.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((event) => {
            const name = (event.meta?.title as string) || (event.meta?.name as string) || ''
            return (
              <li key={event.id} className="flex items-start gap-3">
                <div className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#7A808A]" />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-[var(--text-secondary)]">
                    <span className="text-[var(--text)]">{labelForType(event.type)}</span>
                    {name ? <span className="text-[var(--text-muted)]"> · {name}</span> : null}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{formatDateMedium(event.createdAt.slice(0, 10))}</p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </WidgetFrame>
  )
}
