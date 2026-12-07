import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useRepoQuery } from '@/hooks/useRepoQuery'
import { tasksRepository } from '@/core/repositories/tasks'
import { projectsRepository } from '@/core/repositories/projects'
import { categoriesRepository } from '@/core/repositories/categories'
import { customFieldsRepository } from '@/core/repositories/custom-fields'
import { db } from '@/core/database/db'
import { TaskDetailPanel } from './TaskDetailPanel'
import { useAppStore } from '@/stores/app-store'
import type { Objective } from '@/types'

export function TaskDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const workspace = useAppStore((s) => s.workspace)
  const { data: task, refresh } = useRepoQuery(() => (id ? tasksRepository.get(id) : Promise.resolve(undefined)), [id])
  const spaceId = task?.spaceId
  const { data: projects } = useRepoQuery(() => (spaceId ? projectsRepository.listBySpace(spaceId) : Promise.resolve([])), [spaceId])
  const { data: objectives } = useRepoQuery(async () => (spaceId ? db.objectives.where('spaceId').equals(spaceId).toArray() : [] as Objective[]), [spaceId])
  const { data: categories } = useRepoQuery(() => (spaceId ? categoriesRepository.listBySpace(spaceId, 'task') : Promise.resolve([])), [spaceId])
  const { data: fieldDefs } = useRepoQuery(() => (workspace ? customFieldsRepository.list(workspace.id, 'task') : Promise.resolve([])), [workspace?.id])

  if (!task) return <div className="py-10 text-[14px] text-[var(--text-secondary)]">Task not found. <Link to="/tasks" className="underline">Back to tasks</Link></div>

  return (
    <div>
      <div className="mb-4">
        <Link to="/tasks" className="inline-flex items-center gap-2 text-[13px] text-[var(--text-muted)] hover:text-[var(--text)]"><ArrowLeft size={14} />Back to tasks</Link>
      </div>
      <TaskDetailPanel
        task={task}
        projects={projects ?? []}
        objectives={objectives ?? []}
        categories={categories ?? []}
        customFieldDefs={fieldDefs ?? []}
        onClose={() => navigate('/tasks')}
        onChanged={refresh}
      />
    </div>
  )
}
