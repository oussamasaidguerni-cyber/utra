# UTRA — Data Model (v1 schema)

## Core entities
- **Workspace**: id, name, timestamps.
- **Space**: id, workspaceId, name, description, icon, color, order, archived, enabledModules[], timestamps.
- **AppSettings** (singleton `id='app'`): activeWorkspaceId, activeSpaceId, theme, sidebarCollapsed, sidebarOrder, enabledModules, dashboardId, currency, weekStartsOn, reducedMotion.

## Productivity
- **Task**: workspaceId, spaceId, projectId?, objectiveId?, parentTaskId?, title, description, status(todo/in_progress/done/archived), priority, dueDate, startDate, completedAt, categoryId?, tags[], customFields, order, timestamps.
- **Project**: workspaceId, spaceId, name, description, status(active/paused/completed/archived), start/target dates, progressManual?, categoryId, tags, customFields, timestamps.
- **Habit**: workspaceId, spaceId, name, description, type(binary/numeric/duration), target, unit, schedule(daily/weekly/custom+days), color, archived, timestamps.
- **HabitEntry**: habitId, date, value, note, timestamps. Unique by `[habitId+date]` in practice.
- **Objective**: workspaceId, spaceId, title, description, status, targetDate, categoryId, tags, timestamps.
- **Milestone**: objectiveId?, projectId?, title, done, dueDate, completedAt, order, timestamps. (belongs to an objective or a project)

## Personal knowledge / reflection
- **JournalEntry**: workspaceId, spaceId, date, title?, content, mood?, tags[], timestamps.
- **Note**: workspaceId, spaceId, title, content, tags[], projectId?, objectiveId?, timestamps.
- **Bookmark**: workspaceId, spaceId, title, url, description?, tags[], timestamps.

## Finance
- **FinancialTransaction**: workspaceId, spaceId, type(income/expense), amount, currency, categoryId?, date, note, timestamps.
- **Budget**: workspaceId, spaceId, name, categoryId?, limit, currency, period, timestamps.

## Organization / customization
- **Category**: workspaceId, spaceId?, name, color?, kind.
- **Tag**: workspaceId, name, color?
- **CustomFieldDef**: workspaceId, entity, name, type(text/number/date/select/boolean), options?

## Analytics / system
- **ActivityEvent**: workspaceId, spaceId, type, entityId, entityType, meta, createdAt.
- **Dashboard**: workspaceId, spaceId?, name, isDefault, widgets[].
- **WidgetInstance**: id, widgetType, title?, settings, layout{x,y,w,h}.

## Conventions
- IDs: `crypto.randomUUID()` (fallback prefixed random).
- Timestamps: ISO datetime strings; dates: `YYYY-MM-DD`.
- All records scoped by workspace; most scoped by space.
- Soft/archive patterns used where history matters (`archived`/status).
- Dexie schema versioned (v1). Migrations to be added in future versions.


## Migrations
- **v1**: initial schema.
- **v2** (additive): added `projectId` index to `milestones` so milestones can belong to projects as well as objectives. No data transformation; existing records preserved.
- **v3** (additive): added `objectiveId` index to `projects` and `habits` to support objective linking. No data transformation; existing records preserved.
