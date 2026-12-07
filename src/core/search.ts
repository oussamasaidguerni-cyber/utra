import { db } from '@/core/database/db'
import type { Task, Project, Habit, Objective, JournalEntry, Note } from '@/types'

export interface SearchResults {
  tasks: Task[]
  projects: Project[]
  habits: Habit[]
  objectives: Objective[]
  journal: JournalEntry[]
  notes: Note[]
}

export async function searchWorkspace(query: string, limitPerType = 8): Promise<SearchResults> {
  const q = query.trim().toLowerCase()
  if (!q) return { tasks: [], projects: [], habits: [], objectives: [], journal: [], notes: [] }
  const [tasks, projects, habits, objectives, journal, notes] = await Promise.all([
    db.tasks.filter((t) => !t.parentTaskId && `${t.title} ${t.description ?? ''} ${(t.tags ?? []).join(' ')}`.toLowerCase().includes(q)).limit(limitPerType).toArray(),
    db.projects.filter((p) => `${p.name} ${p.description ?? ''}`.toLowerCase().includes(q)).limit(limitPerType).toArray(),
    db.habits.filter((h) => `${h.name} ${h.description ?? ''}`.toLowerCase().includes(q)).limit(limitPerType).toArray(),
    db.objectives.filter((o) => `${o.title} ${o.description ?? ''}`.toLowerCase().includes(q)).limit(limitPerType).toArray(),
    db.journalEntries.filter((j) => `${j.title ?? ''} ${j.content}`.toLowerCase().includes(q)).limit(limitPerType).toArray(),
    db.notes.filter((n) => `${n.title} ${n.content}`.toLowerCase().includes(q)).limit(limitPerType).toArray(),
  ])
  return { tasks, projects, habits, objectives, journal, notes }
}
