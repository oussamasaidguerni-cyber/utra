# UTRA — Product

## Identity
- **Name:** UTRA
- **Category:** Personal Operating System
- **Positioning:** A modular, adaptive environment for organizing, managing, understanding, and improving different dimensions of personal life.

## Vision
UTRA combines productivity, task/project management, habit tracking, goal management, journaling, personal finance, knowledge capture, and analytics in one coherent local-first environment.

The product does not impose a definition of success. Users define objectives, priorities, categories, routines, and what progress means.

## Core principles
1. **Adaptability** — the system adapts to the individual (spaces, modules, widgets, categories, custom fields).
2. **Clarity** — reduce cognitive overhead; make what matters visible.
3. **Progress** — show meaningful progress through real records and transparent analytics; no fake scores.

## Target experience
- Desktop and mobile equally supported (responsive PWA).
- Dark mode primary.
- Simple by default, powerful when needed.
- Local-first, privacy-conscious, no mandatory account or external service.

## V0.1 foundation (implemented)
- Vite + React + TypeScript application shell.
- UTRA design system (tokens, typography, UI primitives).
- Responsive layout with desktop sidebar and mobile drawer navigation.
- Workspace + Space model with space switching and space management.
- Local-first IndexedDB (Dexie) persistence with versioned schema.
- Repository abstractions for core entities.
- Zustand app store with bootstrap/initialization.
- Widget registry and configurable dashboard (add/remove/reorder/resize/reset).
- Core module pages: Overview, Tasks, Projects, Habits, Objectives, Journal, Insights, Finance, Knowledge.
- Settings (workspace name, preferences, module visibility, JSON export/import/reset).
- Command palette (Ctrl/Cmd+K).
- PWA manifest + service worker via Vite PWA plugin.

## Non-goals (v0.1)
- No cloud sync or mandatory auth.
- No external AI integration.
- No fake analytics or gamified productivity scores.
- No collaboration/multi-user features.
