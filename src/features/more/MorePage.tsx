import { NavLink } from 'react-router-dom'
import { ChevronRight, Boxes, Settings2, CalendarDays, BarChart3, Wallet, BookOpen, Library, Target, Flame, FolderKanban } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { useAppStore } from '@/stores/app-store'

const groups = [
  {
    title: 'Workspace',
    items: [
      { to: '/projects', label: 'Projects', description: 'Outcomes and milestones', icon: FolderKanban },
      { to: '/spaces', label: 'Spaces', description: 'Contexts and module settings', icon: Boxes },
    ],
  },
  {
    title: 'Personal',
    items: [
      { to: '/habits', label: 'Habits', description: 'Daily consistency and history', icon: Flame },
      { to: '/objectives', label: 'Objectives', description: 'Direction and progress sources', icon: Target },
      { to: '/journal', label: 'Journal', description: 'Daily entries and reflection', icon: BookOpen },
      { to: '/knowledge', label: 'Knowledge', description: 'Notes and bookmarks', icon: Library },
    ],
  },
  {
    title: 'Management',
    items: [
      { to: '/finance', label: 'Finance', description: 'Transactions, budgets, savings', icon: Wallet },
      { to: '/insights', label: 'Insights', description: 'Charts and summaries', icon: BarChart3 },
      { to: '/tasks', label: 'Calendar', description: 'Tasks by date', icon: CalendarDays },
    ],
  },
  {
    title: 'Preferences',
    items: [
      { to: '/settings', label: 'Settings', description: 'Theme, modules, data, preferences', icon: Settings2 },
    ],
  },
]

export function MorePage() {
  const spaces = useAppStore((s) => s.spaces)
  const settings = useAppStore((s) => s.settings)
  const activeSpace = spaces.find((s) => s.id === settings?.activeSpaceId) ?? spaces[0]

  return (
    <div className="pb-4">
      <PageHeader
        eyebrow={activeSpace ? `Space · ${activeSpace.name}` : 'Workspace'}
        title="More"
        subtitle="Everything else in your workspace, organized and easy to reach."
      />
      <div className="space-y-6">
        {groups.map((group) => (
          <section key={group.title}>
            <p className="section-label mb-2 px-1">{group.title}</p>
            <div className="overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
              {group.items.map((item, idx) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-3.5 transition-colors ${idx > 0 ? 'border-t border-[var(--border-subtle)]' : ''} ${isActive ? 'bg-[var(--surface)]' : 'hover:bg-[var(--surface-hover)]'}`
                    }
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[rgba(255,255,255,0.03)] text-[var(--text-muted)]">
                      <Icon size={17} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-medium text-[var(--text)]">{item.label}</div>
                      <div className="mt-0.5 text-[12px] text-[var(--text-muted)]">{item.description}</div>
                    </div>
                    <ChevronRight size={16} className="shrink-0 text-[var(--text-muted)]" />
                  </NavLink>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
