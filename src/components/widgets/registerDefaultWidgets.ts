import { registerWidget } from './registry'
import { WelcomeWidget } from './widgets/WelcomeWidget'
import { QuickCaptureWidget } from './widgets/QuickCaptureWidget'
import { PrioritiesWidget } from './widgets/PrioritiesWidget'
import { HabitsSnapshotWidget } from './widgets/HabitsSnapshotWidget'
import { ProjectsSnapshotWidget } from './widgets/ProjectsSnapshotWidget'
import { ActivityWidget } from './widgets/ActivityWidget'
import { DeadlinesWidget } from './widgets/DeadlinesWidget'
import { TaskCompletionWidget } from './widgets/TaskCompletionWidget'
import { ObjectiveProgressWidget } from './widgets/ObjectiveProgressWidget'
import { WeeklyOverviewWidget } from './widgets/WeeklyOverviewWidget'
import { CalendarWidget } from './widgets/CalendarWidget'

let registered = false

export function ensureDefaultWidgetsRegistered() {
  if (registered) return
  registered = true

  registerWidget({
    type: 'welcome',
    name: 'Welcome',
    description: 'A calm introduction to your workspace with key stats.',
    category: 'overview',
    defaultSize: { w: 12, h: 4 },
    supportedSizes: [
      { w: 12, h: 4, label: 'Full width' },
      { w: 8, h: 4, label: 'Wide' },
    ],
    dependencies: ['tasks'],
    component: WelcomeWidget,
  })

  registerWidget({
    type: 'weekly-overview',
    name: 'Weekly overview',
    description: 'A real snapshot of this week: completions, deadlines, habits, and journal entries.',
    category: 'overview',
    defaultSize: { w: 6, h: 5 },
    supportedSizes: [
      { w: 6, h: 5, label: 'Half' },
      { w: 4, h: 5, label: 'Third' },
      { w: 12, h: 5, label: 'Full width' },
    ],
    dependencies: ['tasks', 'habits', 'journal'],
    component: WeeklyOverviewWidget,
  })

  registerWidget({
    type: 'quick-capture',
    name: 'Quick capture',
    description: 'Capture tasks quickly into the active space.',
    category: 'tasks',
    defaultSize: { w: 6, h: 5 },
    supportedSizes: [
      { w: 6, h: 5, label: 'Half' },
      { w: 4, h: 5, label: 'Third' },
      { w: 12, h: 4, label: 'Full width' },
    ],
    dependencies: ['tasks'],
    component: QuickCaptureWidget,
  })

  registerWidget({
    type: 'priorities',
    name: 'Priorities',
    description: 'See the tasks that need attention next.',
    category: 'tasks',
    defaultSize: { w: 6, h: 5 },
    supportedSizes: [
      { w: 6, h: 5, label: 'Half' },
      { w: 4, h: 5, label: 'Third' },
      { w: 12, h: 5, label: 'Full width' },
    ],
    dependencies: ['tasks'],
    component: PrioritiesWidget,
  })

  registerWidget({
    type: 'deadlines',
    name: 'Deadlines',
    description: 'Upcoming and overdue tasks, projects, and objectives in one list.',
    category: 'tasks',
    defaultSize: { w: 6, h: 5 },
    supportedSizes: [
      { w: 4, h: 5, label: 'Third' },
      { w: 6, h: 5, label: 'Half' },
      { w: 12, h: 5, label: 'Full width' },
    ],
    defaultSettings: { days: 14 },
    configSchema: [
      {
        key: 'days',
        label: 'Look-ahead window (days)',
        type: 'number',
        min: 1,
        max: 365,
        default: 14,
        help: 'Overdue items are always included.',
      },
    ],
    dependencies: ['tasks', 'projects', 'objectives'],
    component: DeadlinesWidget,
  })

  registerWidget({
    type: 'task-completion',
    name: 'Task completion',
    description: 'Real completed-task counts over a configurable window.',
    category: 'tasks',
    defaultSize: { w: 4, h: 5 },
    supportedSizes: [
      { w: 4, h: 5, label: 'Third' },
      { w: 6, h: 5, label: 'Half' },
      { w: 12, h: 5, label: 'Full width' },
    ],
    defaultSettings: { days: 14 },
    configSchema: [
      {
        key: 'days',
        label: 'Window (days)',
        type: 'number',
        min: 3,
        max: 90,
        default: 14,
      },
    ],
    dependencies: ['tasks'],
    component: TaskCompletionWidget,
  })

  registerWidget({
    type: 'habits-snapshot',
    name: 'Habits snapshot',
    description: "Today's habits and quick completion.",
    category: 'habits',
    defaultSize: { w: 4, h: 5 },
    supportedSizes: [
      { w: 4, h: 5, label: 'Third' },
      { w: 6, h: 5, label: 'Half' },
    ],
    dependencies: ['habits'],
    component: HabitsSnapshotWidget,
  })

  registerWidget({
    type: 'projects-snapshot',
    name: 'Projects snapshot',
    description: 'Active projects and progress.',
    category: 'projects',
    defaultSize: { w: 4, h: 5 },
    supportedSizes: [
      { w: 4, h: 5, label: 'Third' },
      { w: 6, h: 5, label: 'Half' },
    ],
    dependencies: ['projects', 'tasks'],
    component: ProjectsSnapshotWidget,
  })

  registerWidget({
    type: 'objective-progress',
    name: 'Objective progress',
    description: 'Active objectives with progress from their selected source.',
    category: 'objectives',
    defaultSize: { w: 4, h: 5 },
    supportedSizes: [
      { w: 4, h: 5, label: 'Third' },
      { w: 6, h: 5, label: 'Half' },
    ],
    defaultSettings: { limit: 5 },
    configSchema: [
      {
        key: 'limit',
        label: 'Objectives shown',
        type: 'number',
        min: 1,
        max: 10,
        default: 5,
      },
    ],
    dependencies: ['objectives', 'milestones', 'tasks', 'projects', 'habits'],
    component: ObjectiveProgressWidget,
  })

  registerWidget({
    type: 'calendar',
    name: 'Calendar',
    description: 'A month view of real task, project, and objective deadlines.',
    category: 'system',
    defaultSize: { w: 6, h: 7 },
    supportedSizes: [
      { w: 4, h: 7, label: 'Third' },
      { w: 6, h: 7, label: 'Half' },
      { w: 8, h: 7, label: 'Wide' },
    ],
    dependencies: ['tasks', 'projects', 'objectives'],
    component: CalendarWidget,
  })

  registerWidget({
    type: 'activity-summary',
    name: 'Activity',
    description: 'Recent meaningful actions across your workspace.',
    category: 'overview',
    defaultSize: { w: 4, h: 5 },
    supportedSizes: [
      { w: 4, h: 5, label: 'Third' },
      { w: 6, h: 5, label: 'Half' },
      { w: 12, h: 5, label: 'Full width' },
    ],
    dependencies: ['activity'],
    component: ActivityWidget,
  })
}
