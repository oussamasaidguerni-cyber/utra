import { PageHeader } from '@/components/ui/PageHeader'
import { DashboardView } from '@/components/widgets/DashboardView'
import { GettingStarted } from './GettingStarted'
import { useAppStore } from '@/stores/app-store'

export function OverviewPage() {
  const spaces = useAppStore((s) => s.spaces)
  const settings = useAppStore((s) => s.settings)
  const activeSpace = spaces.find((s) => s.id === settings?.activeSpaceId) ?? spaces[0]

  return (
    <div>
      <PageHeader
        eyebrow={activeSpace ? `Space · ${activeSpace.name}` : 'Workspace'}
        title="Overview"
        subtitle="A clear view of what matters right now — across tasks, habits, projects, and activity."
      />
      <GettingStarted />
      <DashboardView />
    </div>
  )
}
