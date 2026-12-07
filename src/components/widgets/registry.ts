import type { ComponentType } from 'react'
import type { WidgetInstance } from '@/types'

export interface WidgetRenderProps {
  widget: WidgetInstance
  onChangeSettings: (settings: Record<string, unknown>) => void
}

export type WidgetConfigField =
  | { key: string; label: string; type: 'text'; placeholder?: string; default?: string; help?: string }
  | { key: string; label: string; type: 'number'; min?: number; max?: number; default?: number; help?: string }
  | {
      key: string
      label: string
      type: 'select'
      options: Array<{ value: string; label: string }>
      default?: string
      help?: string
    }
  | { key: string; label: string; type: 'boolean'; default?: boolean; help?: string }

export interface WidgetDefinition {
  type: string
  name: string
  description: string
  category: 'overview' | 'tasks' | 'projects' | 'habits' | 'objectives' | 'system'
  defaultSize: { w: number; h: number }
  minSize?: { w: number; h: number }
  supportedSizes?: Array<{ w: number; h: number; label: string }>
  defaultSettings?: Record<string, unknown>
  /** Optional schema rendered as an in-app widget settings form. */
  configSchema?: WidgetConfigField[]
  /** Data modules this widget reads, shown to the user when adding it. */
  dependencies?: string[]
  component: ComponentType<WidgetRenderProps>
}

type Registry = Map<string, WidgetDefinition>

const registry: Registry = new Map()

export function registerWidget(def: WidgetDefinition) {
  registry.set(def.type, def)
}

export function getWidgetDef(type: string): WidgetDefinition | undefined {
  return registry.get(type)
}

export function listWidgetDefs(): WidgetDefinition[] {
  return Array.from(registry.values())
}

export function getRegistry(): Registry {
  return registry
}
