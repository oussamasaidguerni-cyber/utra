import { Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '@/app/layouts/AppLayout'
import { lazyPage } from './lazyPage'
import { RouteErrorBoundary } from './RouteErrorBoundary'

const OverviewPage = lazyPage(() => import('@/features/overview/OverviewPage').then((m) => ({ default: m.OverviewPage })))
const TasksPage = lazyPage(() => import('@/features/tasks/TasksPage').then((m) => ({ default: m.TasksPage })))
const TaskDetailPage = lazyPage(() => import('@/features/tasks/TaskDetailPage').then((m) => ({ default: m.TaskDetailPage })))
const ProjectsPage = lazyPage(() => import('@/features/projects/ProjectsPage').then((m) => ({ default: m.ProjectsPage })))
const ProjectDetailPage = lazyPage(() => import('@/features/projects/ProjectDetailPage').then((m) => ({ default: m.ProjectDetailPage })))
const HabitsPage = lazyPage(() => import('@/features/habits/HabitsPage').then((m) => ({ default: m.HabitsPage })))
const ObjectivesPage = lazyPage(() => import('@/features/objectives/ObjectivesPage').then((m) => ({ default: m.ObjectivesPage })))
const ObjectiveDetailPage = lazyPage(() => import('@/features/objectives/ObjectiveDetailPage').then((m) => ({ default: m.ObjectiveDetailPage })))
const JournalPage = lazyPage(() => import('@/features/journal/JournalPage').then((m) => ({ default: m.JournalPage })))
const InsightsPage = lazyPage(() => import('@/features/insights/InsightsPage').then((m) => ({ default: m.InsightsPage })))
const FinancePage = lazyPage(() => import('@/features/finance/FinancePage').then((m) => ({ default: m.FinancePage })))
const KnowledgePage = lazyPage(() => import('@/features/knowledge/KnowledgePage').then((m) => ({ default: m.KnowledgePage })))
const SpacesPage = lazyPage(() => import('@/features/spaces/SpacesPage').then((m) => ({ default: m.SpacesPage })))
const SettingsPage = lazyPage(() => import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const ActivityPage = lazyPage(() => import('@/features/activity/ActivityPage').then((m) => ({ default: m.ActivityPage })))
const SearchPage = lazyPage(() => import('@/features/search/SearchPage').then((m) => ({ default: m.SearchPage })))
const MorePage = lazyPage(() => import('@/features/more/MorePage').then((m) => ({ default: m.MorePage })))
const ProgressPage = lazyPage(() => import('@/features/progress/ProgressPage').then((m) => ({ default: m.ProgressPage })))

function PageFallback() {
  return (
    <div className="py-10 text-[13px] text-[var(--text-muted)]">Loading…</div>
  )
}

function S({ children }: { children: ReactNode }) {
  return <Suspense fallback={<PageFallback />}>{children}</Suspense>
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <S><OverviewPage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'tasks', element: <S><TasksPage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'tasks/:id', element: <S><TaskDetailPage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'projects', element: <S><ProjectsPage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'projects/:id', element: <S><ProjectDetailPage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'habits', element: <S><HabitsPage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'objectives', element: <S><ObjectivesPage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'objectives/:id', element: <S><ObjectiveDetailPage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'journal', element: <S><JournalPage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'journal/:id', element: <S><JournalPage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'insights', element: <S><InsightsPage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'finance', element: <S><FinancePage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'knowledge', element: <S><KnowledgePage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'knowledge/:id', element: <S><KnowledgePage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'spaces', element: <S><SpacesPage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'search', element: <S><SearchPage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'activity', element: <S><ActivityPage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'more', element: <S><MorePage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'progress', element: <S><ProgressPage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: 'settings', element: <S><SettingsPage /></S>, errorElement: <RouteErrorBoundary /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
], { basename: import.meta.env.BASE_URL })
