# UTRA

UTRA is a local-first Personal Operating System for organizing work and life in one place. It brings tasks, projects, habits, objectives, journal entries, knowledge, finance tracking, and dashboards into a single coherent workspace.

## Features

- **Dashboard**: customizable widgets, multiple dashboards, persistent layout.
- **Tasks**: list/board/calendar views, priorities, statuses, due dates, projects/objectives links, recurring tasks.
- **Projects**: milestones, linked tasks, progress tracking, related records.
- **Habits**: scheduled tracking, completion/skip history, consistency/streak analytics.
- **Objectives**: manual/task/project/habit/milestone-based progress sources.
- **Journal**: dated entries with links to tasks/projects/objectives.
- **Knowledge**: notes and bookmarks with links to related records.
- **Finance**: accounts, transactions, budgets, savings goals (precise minor-unit amounts).
- **Insights**: charts and summaries from real local data.
- **Global navigation**: command palette, search, keyboard shortcuts, quick-create actions.
- **Local-first**: data stored in the browser (IndexedDB/Dexie). No account, no cloud sync.
- **PWA**: installable app shell with service worker/offline asset caching.

## Tech stack

- React 19 + TypeScript
- Vite (rolldown-vite)
- Dexie (IndexedDB)
- Zustand
- React Router
- Tailwind CSS v4
- Recharts
- Vitest + Testing Library
- vite-plugin-pwa

## Local development

```bash
npm install
npm run dev
```

## Scripts

```bash
npm run dev        # start dev server
npm run typecheck  # TypeScript check
npm test           # run tests
npm run build      # production build
npm run preview    # preview production build
```

## Install as a PWA (phone/desktop)

1. Open the deployed HTTPS URL in a supported browser (Chrome/Edge/Android, Safari on iOS).
2. Use “Install app” / “Add to Home Screen”.
3. Launch UTRA from your home screen.

Notes:
- UTRA stores data locally on the device/browser profile where it is used.
- Offline support covers the app shell/static assets; use the same device/browser profile to keep your local data.

## Deployment (Vercel)

This is a static Vite SPA with local IndexedDB storage (no backend required).

- Build command: `npm run build`
- Output directory: `dist`
- SPA routing: handled by `vercel.json` rewrite to `/index.html`

## Current limitations

- Local-only data (no sync/auth/cloud backup).
- No real-time collaboration.
- Data is per-browser/device unless exported/imported manually.
- SVG app icon is used (may be less optimal on some platforms than PNG icons).
- Large main JS bundle (code-splitting applied, further optimization possible).

## License

No license has been specified for this repository yet.
