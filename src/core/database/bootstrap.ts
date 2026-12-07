import { db } from './db'
import { createId } from '@/lib/id'
import { nowISO } from '@/lib/date'
import { DEFAULT_ENABLED_MODULES } from '@/lib/modules'
import type { AppSettings, Dashboard, Space, Workspace, WidgetInstance } from '@/types'

const DEFAULT_WORKSPACE_ID = 'ws_default'

function defaultWidgets(): WidgetInstance[] {
  return [
    {
      id: createId(),
      widgetType: 'welcome',
      title: 'Welcome to UTRA',
      settings: {},
      layout: { x: 0, y: 0, w: 12, h: 4 },
    },
    {
      id: createId(),
      widgetType: 'weekly-overview',
      title: 'Weekly overview',
      settings: {},
      layout: { x: 0, y: 4, w: 6, h: 5 },
    },
    {
      id: createId(),
      widgetType: 'quick-capture',
      title: 'Quick capture',
      settings: {},
      layout: { x: 6, y: 4, w: 6, h: 5 },
    },
    {
      id: createId(),
      widgetType: 'priorities',
      title: 'Priorities',
      settings: {},
      layout: { x: 0, y: 9, w: 6, h: 5 },
    },
    {
      id: createId(),
      widgetType: 'deadlines',
      title: 'Deadlines',
      settings: { days: 14 },
      layout: { x: 6, y: 9, w: 6, h: 5 },
    },
    {
      id: createId(),
      widgetType: 'habits-snapshot',
      title: 'Habits',
      settings: {},
      layout: { x: 0, y: 14, w: 4, h: 5 },
    },
    {
      id: createId(),
      widgetType: 'projects-snapshot',
      title: 'Active projects',
      settings: {},
      layout: { x: 4, y: 14, w: 4, h: 5 },
    },
    {
      id: createId(),
      widgetType: 'activity-summary',
      title: 'Activity',
      settings: {},
      layout: { x: 8, y: 14, w: 4, h: 5 },
    },
  ]
}

export interface BootstrapResult {
  workspace: Workspace
  spaces: Space[]
  settings: AppSettings
  dashboard: Dashboard
}

export async function bootstrapDatabase(): Promise<BootstrapResult> {
  if (!db.isOpen()) {
    await db.open()
  }
  return db.transaction('rw', [db.workspaces, db.spaces, db.settings, db.dashboards], async () => {
    const now = nowISO()

    let workspace = await db.workspaces.get(DEFAULT_WORKSPACE_ID)
    if (!workspace) {
      workspace = {
        id: DEFAULT_WORKSPACE_ID,
        name: 'Personal Workspace',
        createdAt: now,
        updatedAt: now,
      }
      await db.workspaces.add(workspace)
    }

    let spaces = await db.spaces.where('workspaceId').equals(workspace.id).sortBy('order')
    if (spaces.length === 0) {
      const defaults: Array<Pick<Space, 'name' | 'icon' | 'description'>> = [
        { name: 'Personal', icon: 'User', description: 'Life, routines, and personal goals.' },
        { name: 'Education', icon: 'GraduationCap', description: 'Learning, courses, and study.' },
        { name: 'Projects', icon: 'FolderKanban', description: 'Focused work and ongoing builds.' },
      ]
      const created: Space[] = defaults.map((s, i) => ({
        id: createId(),
        workspaceId: workspace!.id,
        name: s.name,
        description: s.description,
        icon: s.icon,
        order: i,
        archived: false,
        enabledModules: [...DEFAULT_ENABLED_MODULES],
        createdAt: now,
        updatedAt: now,
      }))
      await db.spaces.bulkAdd(created)
      spaces = created
    }

    let dashboard = await db.dashboards
      .where('workspaceId')
      .equals(workspace.id)
      .filter((d) => d.isDefault && !d.spaceId)
      .first()

    if (!dashboard) {
      dashboard = {
        id: createId(),
        workspaceId: workspace.id,
        spaceId: undefined,
        name: 'Overview',
        isDefault: true,
        widgets: defaultWidgets(),
        createdAt: now,
        updatedAt: now,
      }
      await db.dashboards.add(dashboard)
    }

    let settings = await db.settings.get('app')
    if (!settings) {
      settings = {
        id: 'app',
        activeWorkspaceId: workspace.id,
        activeSpaceId: spaces[0]?.id ?? null,
        theme: 'dark',
        sidebarCollapsed: false,
        sidebarOrder: [...DEFAULT_ENABLED_MODULES],
        enabledModules: [...DEFAULT_ENABLED_MODULES],
        dashboardId: dashboard.id,
        currency: 'USD',
        weekStartsOn: 1,
        reducedMotion: 'system',
        updatedAt: now,
      }
      await db.settings.add(settings)
    } else {
      // Heal references if missing
      let changed = false
      const s = settings
      if (!s.dashboardId || !(await db.dashboards.get(s.dashboardId))) {
        s.dashboardId = dashboard.id
        changed = true
      }
      const activeSpaceExists = s.activeSpaceId
        ? spaces.some((sp) => sp.id === s.activeSpaceId)
        : false
      if (!activeSpaceExists) {
        s.activeSpaceId = spaces[0]?.id ?? null
        changed = true
      }
      if (changed) {
        s.updatedAt = now
        await db.settings.put(s)
      }
      settings = s
    }

    if (!settings) throw new Error('Failed to initialize settings')
    return { workspace, spaces, settings, dashboard }
  })
}
