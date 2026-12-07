import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '@/app/layouts/AppLayout'

const OverviewPage = lazy(() => import('@/features/overview/OverviewPage').then((m) => ({ default: m.OverviewPage })))
const TasksPage = lazy(() => import('@/features/tasks/TasksPage').then((m) => ({ default: m.TasksPage })))
const TaskDetailPage = lazy(() => import('@/features/tasks/TaskDetailPage').then((m) => ({ default: m.TaskDetailPage })))
const ProjectsPage = lazy(() => import('@/features/projects/ProjectsPage').then((m) => ({ default: m.ProjectsPage })))
const ProjectDetailPage = lazy(() => import('@/features/projects/ProjectDetailPage').then((m) => ({ default: m.ProjectDetailPage })))
const HabitsPage = lazy(() => import('@/features/habits/HabitsPage').then((m) => ({ default: m.HabitsPage })))
const ObjectivesPage = lazy(() => import('@/features/objectives/ObjectivesPage').then((m) => ({ default: m.ObjectivesPage })))
const ObjectiveDetailPage = lazy(() => import('@/features/objectives/ObjectiveDetailPage').then((m) => ({ default: m.ObjectiveDetailPage })))
const JournalPage = lazy(() => import('@/features/journal/JournalPage').then((m) => ({ default: m.JournalPage })))
const InsightsPage = lazy(() => import('@/features/insights/InsightsPage').then((m) => ({ default: m.InsightsPage })))
const FinancePage = lazy(() => import('@/features/finance/FinancePage').then((m) => ({ default: m.FinancePage })))
const KnowledgePage = lazy(() => import('@/features/knowledge/KnowledgePage').then((m) => ({ default: m.KnowledgePage })))
const SpacesPage = lazy(() => import('@/features/spaces/SpacesPage').then((m) => ({ default: m.SpacesPage })))
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const ActivityPage = lazy(() => import('@/features/activity/ActivityPage').then((m) => ({ default: m.ActivityPage })))
const SearchPage = lazy(() => import('@/features/search/SearchPage').then((m) => ({ default: m.SearchPage })))
const MorePage = lazy(() => import('@/features/more/MorePage').then((m) => ({ default: m.MorePage })))
const ProgressPage = lazy(() => import('@/features/progress/ProgressPage').then((m) => ({ default: m.ProgressPage })))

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
    children: [
      { index: true, element: <S><OverviewPage /></S> },
      { path: 'tasks', element: <S><TasksPage /></S> },
      { path: 'tasks/:id', element: <S><TaskDetailPage /></S> },
      { path: 'projects', element: <S><ProjectsPage /></S> },
      { path: 'projects/:id', element: <S><ProjectDetailPage /></S> },
      { path: 'habits', element: <S><HabitsPage /></S> },
      { path: 'objectives', element: <S><ObjectivesPage /></S> },
      { path: 'objectives/:id', element: <S><ObjectiveDetailPage /></S> },
      { path: 'journal', element: <S><JournalPage /></S> },
      { path: 'journal/:id', element: <S><JournalPage /></S> },
      { path: 'insights', element: <S><InsightsPage /></S> },
      { path: 'finance', element: <S><FinancePage /></S> },
      { path: 'knowledge', element: <S><KnowledgePage /></S> },
      { path: 'knowledge/:id', element: <S><KnowledgePage /></S> },
      { path: 'spaces', element: <S><SpacesPage /></S> },
      { path: 'search', element: <S><SearchPage /></S> },
      { path: 'activity', element: <S><ActivityPage /></S> },
      { path: 'more', element: <S><MorePage /></S> },
      { path: 'progress', element: <S><ProgressPage /></S> },
      { path: 'settings', element: <S><SettingsPage /></S> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
], { basename: import.meta.env.BASE_URL })
