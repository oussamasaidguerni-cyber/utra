import { create } from 'zustand'
import type { AppSettings, Dashboard, Space, Workspace } from '@/types'
import { bootstrapDatabase } from '@/core/database/bootstrap'
import { settingsRepository } from '@/core/repositories/settings'
import { spacesRepository } from '@/core/repositories/spaces'
import { dashboardsRepository } from '@/core/repositories/dashboards'

interface AppState {
  ready: boolean
  loading: boolean
  error: string | null
  workspace: Workspace | null
  spaces: Space[]
  settings: AppSettings | null
  activeDashboard: Dashboard | null

  // UI
  mobileNavOpen: boolean
  commandPaletteOpen: boolean
  shortcutsOpen: boolean

  init: () => Promise<void>
  refreshSpaces: () => Promise<void>
  refreshDashboard: () => Promise<void>
  setActiveDashboard: (dashboardId: string) => Promise<void>
  setActiveSpace: (spaceId: string) => Promise<void>
  setMobileNavOpen: (open: boolean) => void
  setCommandPaletteOpen: (open: boolean) => void
  setShortcutsOpen: (open: boolean) => void
  updateSettings: (patch: Partial<Omit<AppSettings, 'id'>>) => Promise<void>
  createSpace: (input: { name: string; description?: string; icon?: string }) => Promise<Space | null>
  updateSpace: (id: string, patch: Partial<Pick<Space, 'name' | 'description' | 'icon' | 'enabledModules' | 'archived'>>) => Promise<void>
}

export const useAppStore = create<AppState>((set, get) => ({
  ready: false,
  loading: false,
  error: null,
  workspace: null,
  spaces: [],
  settings: null,
  activeDashboard: null,
  mobileNavOpen: false,
  commandPaletteOpen: false,
  shortcutsOpen: false,

  init: async () => {
    if (get().loading || get().ready) return
    set({ loading: true, error: null })
    try {
      const { workspace, spaces, settings, dashboard } = await bootstrapDatabase()
      set({
        workspace,
        spaces,
        settings,
        activeDashboard: dashboard,
        ready: true,
        loading: false,
      })
    } catch (err) {
      console.error('UTRA bootstrap failed', err)
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to initialize UTRA.',
      })
    }
  },

  refreshSpaces: async () => {
    const { workspace } = get()
    if (!workspace) return
    const spaces = await spacesRepository.listByWorkspace(workspace.id)
    set({ spaces })
  },

  refreshDashboard: async () => {
    const { settings, workspace } = get()
    if (!workspace) return
    const dashboardId = settings?.dashboardId
    let dashboard = dashboardId ? await dashboardsRepository.get(dashboardId) : undefined
    if (!dashboard) dashboard = await dashboardsRepository.getDefault(workspace.id)
    if (!dashboard) {
      const all = await dashboardsRepository.listByWorkspace(workspace.id)
      dashboard = all[0]
    }
    set({ activeDashboard: dashboard ?? null })
  },

  setActiveDashboard: async (dashboardId: string) => {
    const settings = await settingsRepository.update({ dashboardId })
    const dashboard = await dashboardsRepository.get(dashboardId)
    set({ settings, activeDashboard: dashboard ?? null })
  },

  setActiveSpace: async (spaceId: string) => {
    const settings = await settingsRepository.update({ activeSpaceId: spaceId })
    set({ settings, mobileNavOpen: false })
  },

  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setShortcutsOpen: (open) => set({ shortcutsOpen: open }),

  updateSettings: async (patch) => {
    const settings = await settingsRepository.update(patch)
    set({ settings })
  },

  createSpace: async (input) => {
    const { workspace } = get()
    if (!workspace) return null
    const space = await spacesRepository.create({
      workspaceId: workspace.id,
      name: input.name,
      description: input.description,
      icon: input.icon,
    })
    await get().refreshSpaces()
    return space
  },

  updateSpace: async (id, patch) => {
    await spacesRepository.update(id, patch)
    await get().refreshSpaces()
    // If active space was archived, switch
    const { settings, spaces } = get()
    if (patch.archived && settings?.activeSpaceId === id) {
      const next = spaces.find((s) => s.id !== id)
      if (next) await get().setActiveSpace(next.id)
    }
  },
}))
