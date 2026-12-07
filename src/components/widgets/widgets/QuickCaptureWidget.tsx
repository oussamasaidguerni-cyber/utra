import { useState } from 'react'
import { Plus } from 'lucide-react'
import { WidgetFrame } from '../WidgetFrame'
import type { WidgetRenderProps } from '../registry'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useAppStore } from '@/stores/app-store'
import { tasksRepository } from '@/core/repositories/tasks'

export function QuickCaptureWidget(_props: WidgetRenderProps) {
  const settings = useAppStore((s) => s.settings)
  const workspace = useAppStore((s) => s.workspace)
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)

  async function addTask() {
    const value = title.trim()
    if (!value || !workspace || !settings?.activeSpaceId) return
    setSaving(true)
    try {
      await tasksRepository.create({
        workspaceId: workspace.id,
        spaceId: settings.activeSpaceId,
        title: value,
        priority: 'medium',
        status: 'todo',
      })
      setTitle('')
      // notify other widgets by dispatching a simple event
      window.dispatchEvent(new CustomEvent('utra:data-changed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <WidgetFrame title="Quick capture" subtitle="Add a task to the active space.">
      <div className="flex h-full flex-col">
        <div className="flex gap-2">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs to be done?"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void addTask()
              }
            }}
          />
          <Button variant="primary" onClick={() => void addTask()} disabled={saving || !title.trim()} aria-label="Add task">
            <Plus size={15} />
            <span className="hidden sm:inline">Add</span>
          </Button>
        </div>
        <p className="mt-4 text-[12px] leading-6 text-[var(--text-muted)]">
          Capture now, organize later. Tasks you add here land in the current space and can be refined from the Tasks module.
        </p>
        <div className="mt-auto pt-6 border-t border-[var(--border-subtle)]">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-[var(--text-muted)]">Target</span>
            <span className="text-[var(--text-secondary)]">Active space inbox</span>
          </div>
        </div>
      </div>
    </WidgetFrame>
  )
}
