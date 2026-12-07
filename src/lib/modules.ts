import type { ModuleId } from '@/types'

export interface ModuleDef {
  id: ModuleId
  label: string
  description: string
  icon: string // lucide icon name
  optional: boolean
  route: string
}

export const MODULES: ModuleDef[] = [
  { id: 'overview', label: 'Overview', description: 'Your command center.', icon: 'LayoutDashboard', optional: false, route: '/' },
  { id: 'tasks', label: 'Tasks', description: 'Track and complete work.', icon: 'CheckSquare2', optional: false, route: '/tasks' },
  { id: 'projects', label: 'Projects', description: 'Organize work into outcomes.', icon: 'FolderKanban', optional: false, route: '/projects' },
  { id: 'habits', label: 'Habits', description: 'Build consistency over time.', icon: 'Flame', optional: false, route: '/habits' },
  { id: 'objectives', label: 'Objectives', description: 'Define and measure long-term direction.', icon: 'Target', optional: false, route: '/objectives' },
  { id: 'journal', label: 'Journal', description: 'A private space for reflection.', icon: 'BookOpen', optional: false, route: '/journal' },
  { id: 'insights', label: 'Insights', description: 'See patterns in real activity.', icon: 'ChartColumn', optional: false, route: '/insights' },
  { id: 'finance', label: 'Finance', description: 'Track money with clarity.', icon: 'Wallet', optional: true, route: '/finance' },
  { id: 'knowledge', label: 'Knowledge', description: 'Notes and references.', icon: 'Library', optional: true, route: '/knowledge' },
]

export const DEFAULT_ENABLED_MODULES: ModuleId[] = [
  'overview',
  'tasks',
  'projects',
  'habits',
  'objectives',
  'journal',
  'insights',
]

export const ALL_MODULE_IDS: ModuleId[] = MODULES.map((m) => m.id)

export function getModule(id: ModuleId): ModuleDef {
  const m = MODULES.find((x) => x.id === id)
  if (!m) throw new Error(`Unknown module: ${id}`)
  return m
}
