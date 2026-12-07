# UTRA — Architecture

## Stack
- React 19 + TypeScript + Vite
- Tailwind CSS v4 (`@tailwindcss/vite`)
- Zustand (app state)
- Dexie (IndexedDB)
- Zod (validation foundation; schemas to expand per module)
- Recharts (charts)
- Lucide React (icons)
- Vite PWA plugin (service worker/manifest)

## Structure
```
src/
  app/            # App bootstrap, layouts, routing
  components/     # Reusable UI, navigation, widgets, charts, forms
  features/       # Feature modules (overview, tasks, projects, habits, objectives, journal, insights, finance, knowledge, spaces, settings)
  core/           # database, repositories, validation, events, analytics, settings
  stores/         # Zustand stores
  hooks/          # shared hooks
  lib/            # utilities (id, date, cn, module defs)
  types/          # shared domain types
  styles/         # (tokens live in index.css)
```

## Key decisions
- **Local-first:** all data in IndexedDB; no backend required.
- **Repository pattern:** UI/hooks call repositories, repositories use Dexie. UI does not import Dexie directly (except Settings page uses db for bulk export/import/reset as an infrastructure operation).
- **Bootstrap:** `bootstrapDatabase()` ensures workspace, default spaces, default dashboard, and settings exist on first run; idempotent.
- **Widget registry:** widgets registered by type with metadata (name, description, default size, supported sizes, component). Dashboard stores widget instances/layout as data.
- **Dashboard layout:** 12-col CSS grid on desktop with stored `{x,y,w,h}`; mobile stacks. Customize mode supports add/remove/reorder/resize/reset.
- **Activity events:** repositories record meaningful events (task/project/habit actions) for insights.
- **Routing:** React Router with nested layout route; module routes under `/`.

## State
- `useAppStore` holds bootstrapped workspace/spaces/settings/active dashboard and UI state.
- Feature data is queried via small `useRepoQuery` hook (async load + refresh + `utra:data-changed` event).

## Future extension points
- Add new widget types by registering definitions.
- Add module-specific repositories/stores without changing shell.
- Introduce sync by swapping repository implementations behind same interfaces.
- Add AI layer as optional service consuming analytics/read models only.
