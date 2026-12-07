import { FolderKanban } from 'lucide-react'
import { Link } from 'react-router-dom'
import { WidgetFrame } from '../WidgetFrame'
import type { WidgetRenderProps } from '../registry'
import { useAppStore } from '@/stores/app-store'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { projectsRepository } from '@/core/repositories/projects'
import { tasksRepository } from '@/core/repositories/tasks'
import { Badge } from '@/components/ui/Badge'

export function ProjectsSnapshotWidget(_props: WidgetRenderProps) {
  const settings = useAppStore((s) => s.settings)
  const { data: projects } = useRepoQuery(
    () => (settings?.activeSpaceId ? projectsRepository.listBySpace(settings.activeSpaceId) : Promise.resolve([])),
    [settings?.activeSpaceId],
  )
  const { data: tasks } = useRepoQuery(
    () => (settings?.activeSpaceId ? tasksRepository.listBySpace(settings.activeSpaceId) : Promise.resolve([])),
    [settings?.activeSpaceId],
  )

  const items = (projects ?? []).filter((p) => p.status === 'active').slice(0, 5)

  return (
    <WidgetFrame
      title="Active projects"
      subtitle="Current focus areas."
      action={<Link to="/projects" className="text-[12px] text-[var(--text-secondary)] hover:text-[var(--text)]">View all</Link>}
    >
      {items.length === 0 ? (
        <div className="flex h-full min-h-[140px] flex-col items-start justify-center">
          <FolderKanban size={20} className="mb-3 text-[var(--text-muted)]" />
          <p className="text-[14px] text-[var(--text-secondary)]">No active projects.</p>
          <p className="mt-1 text-[12px] text-[var(--text-muted)]">Projects help group related work and track outcomes.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((project) => {
            const projectTasks = (tasks ?? []).filter((t) => t.projectId === project.id)
            const done = projectTasks.filter((t) => t.status === 'done').length
            const total = projectTasks.length
            const pct = total > 0 ? Math.round((done / total) * 100) : (project.progressManual ?? 0)
            return (
              <li key={project.id} className="group">
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate text-[13px] text-[var(--text)]">{project.name}</p>
                  <span className="shrink-0 text-[11px] tabular-nums text-[var(--text-muted)]">{total > 0 ? `${done}/${total}` : `${pct}%`}</span>
                </div>
                <div className="mt-2 h-1 rounded-full bg-[#23272D]">
                  <div className="h-1 rounded-full bg-[#AEB4BD]" style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </WidgetFrame>
  )
}
